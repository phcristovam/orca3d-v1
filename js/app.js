/*
 * Orça3D · interface: envio de arquivo, preenchimento dos campos,
 * cálculo ao vivo, custos salvos no navegador e cópia do orçamento.
 */
(function () {
  'use strict';
  const P = window.Orca3D;
  const F = window.Orca3DFiles;
  const O = window.Orca3DOcr;
  const $ = id => document.getElementById(id);

  const STORE_KEY = 'orca3d.custos.v1';
  const QUOTE_KEY = 'orca3d.orcamento.v1';
  const QUOTE_DEFAULTS = { pix: '5', valid: '7', business: '', contact: '', lastNumber: 0 };
  const DEFAULTS = { filament: '100', kwh: '0,95', watts: '100', margin: '500', machine: '0', failure: '0', extras: '0' };
  const COST_FIELDS = Object.keys(DEFAULTS);
  const OPTIONAL = ['machine', 'failure', 'extras'];

  const HINTS = {}; // texto original de cada dica, para restaurar
  let loadToken = 0;
  let plates = [];
  let lastQuote = null;
  let copyTimer = null;
  let emitTimer = null;

  /** Medição: registra só o nome da ação, nunca valores, arquivos ou nomes. */
  const track = (name, once) => { if (window.czmTracking) window.czmTracking.acao(name, once); };

  /** Quantidade: conta uma vez por mudança, depois que a pessoa para de mexer. */
  let countedQty = 1, qtyTimer = null;
  function trackQuantity() {
    clearTimeout(qtyTimer);
    qtyTimer = setTimeout(() => {
      if (!lastQuote || lastQuote.quantity === countedQty) return;
      countedQty = lastQuote.quantity;
      track('quantidade_alterada');
    }, 1000);
  }

  /* ---------- custos salvos ---------- */

  function loadSettings() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (_) { saved = {}; }
    for (const key of COST_FIELDS) $(key).value = saved[key] != null ? saved[key] : DEFAULTS[key];
    if (OPTIONAL.some(k => P.parseNumber($(k).value) > 0)) $('advanced').open = true;
  }

  function saveSettings() {
    const data = {};
    for (const key of COST_FIELDS) data[key] = $(key).value;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (_) { /* modo anônimo etc. */ }
  }

  function loadQuoteSettings() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(QUOTE_KEY)) || {}; } catch (_) { saved = {}; }
    return { ...QUOTE_DEFAULTS, ...saved };
  }

  function saveQuoteSettings(patchData) {
    const data = { ...loadQuoteSettings(), ...patchData };
    try { localStorage.setItem(QUOTE_KEY, JSON.stringify(data)); } catch (_) { /* modo anônimo etc. */ }
    return data;
  }

  /** Desconto do Pix em uso: o da janela (se aberta) ou o salvo. */
  function currentPixPct() {
    const dlg = $('quoteDialog');
    const raw = dlg.open ? $('qPix').value : loadQuoteSettings().pix;
    const v = P.parseNumber(raw);
    return Number.isFinite(v) && v >= 0 && v < 100 ? v : 0;
  }

  /* ---------- status e campos ---------- */

  function setStatus(tone, text) {
    const el = $('status');
    el.dataset.tone = tone;
    el.textContent = text;
    $('statusFix').hidden = true;
  }

  /** Mostra um botão de correção rápida embaixo do status. */
  function offerFix(label, action) {
    const btn = $('statusFix');
    btn.textContent = label;
    btn.onclick = () => { action(); btn.hidden = true; };
    btn.hidden = false;
  }

  function setHint(id, text, tone) {
    const el = $(`${id}Hint`);
    if (!el) return;
    el.textContent = text != null ? text : HINTS[id];
    el.className = tone || '';
  }

  function markField(id, invalid, message) {
    $(id).setAttribute('aria-invalid', invalid ? 'true' : 'false');
    if (invalid) setHint(id, message, 'bad');
  }

  function flash(id) {
    const el = $(id);
    el.classList.remove('filled');
    void el.offsetWidth; // reinicia a animação
    el.classList.add('filled');
  }

  function toInputGrams(grams) {
    return P.formatNumber(Math.round(grams * 100) / 100, 2);
  }

  function toInputDuration(minutes) {
    const total = Math.round(minutes);
    const h = Math.floor(total / 60);
    const m = total % 60;
    return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
  }

  function fillPrint(grams, minutes) {
    if (grams) { $('grams').value = toInputGrams(grams); flash('grams'); }
    if (minutes) { $('duration').value = toInputDuration(minutes); flash('duration'); }
  }

  /* ---------- cálculo ---------- */

  function readCost(id, { required }) {
    const raw = $(id).value.trim();
    if (!raw) {
      if (required) { markField(id, true, 'Preencha este valor (pode ser 0)'); return { ok: false }; }
      markField(id, false); setHint(id); return { ok: true, value: 0 };
    }
    const value = P.parseNumber(raw);
    if (!Number.isFinite(value) || value < 0) {
      markField(id, true, 'Digite só o número, ex.: 0,95');
      return { ok: false };
    }
    markField(id, false);
    setHint(id);
    return { ok: true, value };
  }

  function update() {
    const missing = [];
    let valid = true;

    // peso
    const gRaw = $('grams').value.trim();
    const grams = P.parseNumber(gRaw);
    if (!gRaw) { markField('grams', false); setHint('grams'); missing.push('o peso'); }
    else if (!(grams > 0)) { markField('grams', true, 'Digite só o número de gramas, ex.: 36,71'); valid = false; }
    else { markField('grams', false); setHint('grams'); }

    // tempo
    const dRaw = $('duration').value.trim();
    const minutes = P.parseDuration(dRaw);
    if (!dRaw) { markField('duration', false); setHint('duration'); missing.push('o tempo'); }
    else if (!(minutes > 0)) { markField('duration', true, 'Não entendi. Use 2h 35m, 45m ou 1:30'); valid = false; }
    else { markField('duration', false); setHint('duration', `= ${P.formatDuration(minutes)}`, 'good'); }

    // quantidade
    const qRaw = $('quantity').value.trim();
    let quantity = 1;
    if (qRaw) {
      const q = P.parseNumber(qRaw);
      if (!(q >= 1) || Math.round(q) !== q) { markField('quantity', true, 'Use um número inteiro, ex.: 4'); valid = false; }
      else { quantity = q; markField('quantity', false); setHint('quantity', q > 1 ? `${q} peças · o custo de cada peça é multiplicado por ${q}` : null, q > 1 ? 'good' : ''); }
    } else { markField('quantity', false); setHint('quantity'); }

    // custos
    const cost = {};
    for (const key of COST_FIELDS) {
      const r = readCost(key, { required: !OPTIONAL.includes(key) });
      if (!r.ok) valid = false;
      cost[key] = r.value;
    }

    if (missing.length || !valid) {
      lastQuote = null;
      $('resultBody').hidden = true;
      $('resultEmpty').hidden = false;
      $('emptyMsg').textContent = !valid
        ? 'Corrija os campos marcados em vermelho para ver o preço.'
        : missing.length === 2
          ? 'Envie o print ou preencha o peso e o tempo para ver o preço.'
          : `Falta só ${missing[0]} da impressão para calcular.`;
      return;
    }

    const q = P.calcQuote({
      grams, minutes, quantity,
      filamentPrice: cost.filament, kwhPrice: cost.kwh, watts: cost.watts,
      machinePerHour: cost.machine, failurePct: cost.failure, extras: cost.extras, marginPct: cost.margin,
      pixPct: currentPixPct(),
    });
    q.marginPct = cost.margin;
    lastQuote = q;
    render(q);
    track('calculo_feito', true);
    trackQuantity();
  }

  function render(q) {
    $('resultEmpty').hidden = true;
    $('resultBody').hidden = false;
    $('salePrice').textContent = P.money(q.total);
    $('pixLine').hidden = !(q.pixPct > 0);
    $('pixPrice').textContent = P.money(q.pixTotal);
    $('pixNote').textContent = `(${P.formatNumber(q.pixPct, 2)}% de desconto)`;
    $('unitPrice').hidden = q.quantity <= 1;
    $('unitPrice').textContent = `${P.money(q.unitPrice)} por peça (${q.quantity} peças)`;
    $('jobSummary').textContent = q.quantity > 1
      ? `${q.quantity} × ${P.formatNumber(q.gramsUnit, 2)} g = ${P.formatNumber(q.grams, 2)} g de filamento · ${q.quantity} × ${P.formatDuration(q.minutesUnit)} = ${P.formatDuration(q.minutes)} de impressão`
      : `${P.formatNumber(q.grams, 2)} g de filamento · ${P.formatDuration(q.minutes)} de impressão`;
    $('materialCost').textContent = P.money(q.material);
    $('energyCost').textContent = P.money(q.energy);
    $('machineCost').textContent = P.money(q.machine);
    $('failureCost').textContent = P.money(q.failure);
    $('extrasCost').textContent = P.money(q.extras);
    $('machineRow').hidden = !(q.machine > 0);
    $('failureRow').hidden = !(q.failure > 0);
    $('extrasRow').hidden = !(q.extras > 0);
    $('totalCost').textContent = P.money(q.cost);
    $('profitLabel').textContent = `Lucro (margem de ${P.formatNumber(q.marginPct, 2)}%)`;
    $('profitCost').textContent = P.money(q.profit);
    $('formula').textContent = `Custo total de ${P.money(q.cost)} + ${P.formatNumber(q.marginPct, 2)}% de margem = ${P.money(q.total)}.`;
    if ($('quoteDialog').open) renderDialogSummary();
  }

  /* ---------- arquivo / print ---------- */

  function showFile(file, kind) {
    $('dropEmpty').hidden = true;
    $('dropFilled').hidden = false;
    const img = $('preview');
    if (img.dataset.url) { URL.revokeObjectURL(img.dataset.url); delete img.dataset.url; }
    if (kind === 'image') {
      img.dataset.url = URL.createObjectURL(file);
      img.src = img.dataset.url;
      img.hidden = false;
      $('fileChip').hidden = true;
    } else {
      img.hidden = true;
      img.removeAttribute('src');
      $('fileChip').hidden = false;
      $('fileName').textContent = file.name || 'arquivo';
      const ext = (file.name || '').toLowerCase().endsWith('.3mf') ? '3MF' : (file.name || '').split('.').pop().toUpperCase().slice(0, 6);
      $('fileExt').textContent = ext || '?';
    }
  }

  function resetDropzone() {
    const img = $('preview');
    if (img.dataset.url) { URL.revokeObjectURL(img.dataset.url); delete img.dataset.url; }
    img.removeAttribute('src');
    $('dropEmpty').hidden = false;
    $('dropFilled').hidden = true;
    $('fileInput').value = '';
  }

  function clearPrintData() {
    $('grams').value = '';
    $('duration').value = '';
    plates = [];
    $('plates').hidden = true;
    $('platesList').innerHTML = '';
    $('ocrDetails').hidden = true;
    $('ocrDetails').open = false;
    $('ocrText').textContent = '';
  }

  function plateLabel(p) {
    const parts = [`Placa ${p.index}`];
    if (p.grams) parts.push(`${P.formatNumber(p.grams, 2)} g`);
    if (p.minutes) parts.push(P.formatDuration(p.minutes));
    return parts.join(' · ');
  }

  function renderPlates() {
    const list = $('platesList');
    list.innerHTML = '';
    if (plates.length < 2) { $('plates').hidden = true; return; }
    const options = plates.map((p, i) => ({ key: String(i), label: plateLabel(p) }));
    const sumG = plates.reduce((a, p) => a + (p.grams || 0), 0);
    const sumM = plates.reduce((a, p) => a + (p.minutes || 0), 0);
    options.push({ key: 'all', label: `Todas · ${P.formatNumber(sumG, 2)} g · ${P.formatDuration(sumM)}` });
    for (const opt of options) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'plate-btn';
      b.dataset.key = opt.key;
      b.textContent = opt.label;
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => selectPlate(opt.key));
      list.appendChild(b);
    }
    $('plates').hidden = false;
  }

  function selectPlate(key) {
    let grams;
    let minutes;
    if (key === 'all') {
      grams = plates.reduce((a, p) => a + (p.grams || 0), 0);
      minutes = plates.reduce((a, p) => a + (p.minutes || 0), 0);
    } else {
      const p = plates[Number(key)];
      grams = p.grams; minutes = p.minutes;
    }
    $('grams').value = '';
    $('duration').value = '';
    fillPrint(grams, minutes);
    for (const b of $('platesList').children) b.setAttribute('aria-pressed', b.dataset.key === key ? 'true' : 'false');
    update();
  }

  function describeFound(grams, minutes) {
    const parts = [];
    if (grams) parts.push(`${P.formatNumber(grams, 2)} g`);
    if (minutes) parts.push(P.formatDuration(minutes));
    return parts.join(' e ');
  }

  async function loadFile(file) {
    if (!file) return;
    const token = ++loadToken;
    const kind = F.kindOf(file);
    track(kind === 'image' ? 'print_enviado' : 'arquivo_enviado');
    clearPrintData();
    showFile(file, kind);
    update();

    try {
      if (kind === 'image') {
        setStatus('busy', 'Preparando o leitor de imagens… (na primeira vez leva alguns segundos)');
        const r = await O.readSlicerScreenshot(file, p => {
          if (token !== loadToken) return;
          setStatus('busy', p.stage === 'read' ? `Lendo o print (${p.label})… ${p.pct}%` : 'Carregando o leitor de imagens…');
        });
        if (token !== loadToken) return;
        fillPrint(r.grams, r.minutes);
        track(r.grams && r.minutes ? 'leitura_ok' : 'leitura_falhou');
        $('ocrText').textContent = (r.fixes && r.fixes.length ? `[pontos decimais recuperados: ${r.fixes.join(', ')}]\n\n` : '') + (r.text.trim() || '(nenhum texto encontrado)');
        $('ocrDetails').hidden = false;
        const timeFix = P.suggestTimeFix(r.grams, r.minutes);
        if (timeFix) {
          setStatus('warn', `Li ${describeFound(r.grams, r.minutes)}, mas esse tempo parece alto demais para ${P.formatNumber(r.grams, 2)} g. Pode ser que o ponto decimal tenha sumido na leitura (ex.: "${P.formatNumber(timeFix / 60, 1)} h" lido como "${P.formatNumber(r.minutes / 60, 0)}h"). Confira no print.`);
          offerFix(`Usar ${P.formatDuration(timeFix)}`, () => {
            fillPrint(null, timeFix);
            setStatus('ok', `✓ Tempo corrigido para ${P.formatDuration(timeFix)}. Peso: ${P.formatNumber(r.grams, 2)} g.`);
            update();
          });
        } else if (r.grams && r.minutes) {
          const fixedNote = r.fixes && r.fixes.length ? ' Ponto decimal recuperado na leitura.' : '';
          setStatus('ok', `✓ Lido do print: ${describeFound(r.grams, r.minutes)}.${fixedNote} Confira os valores abaixo.`);
        } else if (r.grams || r.minutes) {
          const missingField = r.grams ? 'duration' : 'grams';
          setStatus('warn', `Encontrei só ${describeFound(r.grams, r.minutes)}. Digite ${r.grams ? 'o tempo' : 'o peso'} abaixo.`);
          $(missingField).focus();
        } else {
          setStatus('error', 'Não consegui ler peso e tempo nesse print. Dica: recorte só o quadro de resumo (Win + Shift + S) ou envie o arquivo .gcode.3mf. Você também pode digitar abaixo.');
        }
      } else {
        setStatus('busy', 'Lendo o arquivo…');
        const r = await F.readSliceFile(file);
        if (token !== loadToken) return;
        plates = r.plates;
        const first = plates[0];
        fillPrint(first.grams, first.minutes);
        track(first.grams && first.minutes ? 'leitura_ok' : 'leitura_falhou');
        renderPlates();
        if (plates.length > 1) {
          for (const b of $('platesList').children) b.setAttribute('aria-pressed', b.dataset.key === '0' ? 'true' : 'false');
        }
        const source = `${r.kind}${r.slicer ? ` (${r.slicer})` : ''}`;
        const found = describeFound(first.grams, first.minutes);
        let msg = `✓ Lido do ${source}: ${found}.`;
        if (plates.length > 1) msg = `✓ Lido do ${source}: ${plates.length} placas. Mostrando a placa ${first.index} (${found}).`;
        if (r.estimatedWeight) msg += ' O peso foi estimado pelos metros de filamento (PLA 1,75 mm).';
        if (!first.grams || !first.minutes) {
          setStatus('warn', `${msg} Faltou ${first.grams ? 'o tempo' : 'o peso'}: digite abaixo.`);
        } else {
          setStatus('ok', msg);
        }
      }
    } catch (err) {
      if (token !== loadToken) return;
      const known = err instanceof F.SliceFileError || err instanceof O.OcrUnavailableError;
      if (!known) console.error(err);
      track('leitura_falhou');
      setStatus('error', `${known ? err.message : 'Algo deu errado ao ler esse arquivo.'} Você pode digitar peso e tempo abaixo.`);
    }
    update();
  }

  /* ---------- copiar ---------- */

  function quoteText(q) {
    const lines = [
      'Orçamento de impressão 3D',
      q.quantity > 1
        ? `Material: ${q.quantity} × ${P.formatNumber(q.gramsUnit, 2)} g = ${P.formatNumber(q.grams, 2)} g · Tempo: ${q.quantity} × ${P.formatDuration(q.minutesUnit)} = ${P.formatDuration(q.minutes)}`
        : `Material: ${P.formatNumber(q.grams, 2)} g · Tempo: ${P.formatDuration(q.minutes)}`,
      '',
      `Filamento: ${P.money(q.material)}`,
      `Energia: ${P.money(q.energy)}`,
    ];
    if (q.machine > 0) lines.push(`Desgaste da máquina: ${P.money(q.machine)}`);
    if (q.failure > 0) lines.push(`Reserva para falhas: ${P.money(q.failure)}`);
    if (q.extras > 0) lines.push(`Extras: ${P.money(q.extras)}`);
    lines.push(`Custo total: ${P.money(q.cost)}`);
    lines.push(`Lucro (${P.formatNumber(q.marginPct, 2)}%): ${P.money(q.profit)}`);
    lines.push('');
    lines.push(`Preço sugerido: ${P.money(q.total)}`);
    if (q.quantity > 1) lines.push(`Por peça (${q.quantity} peças): ${P.money(q.unitPrice)}`);
    if (q.pixPct > 0) lines.push(`No Pix (${P.formatNumber(q.pixPct, 2)}% de desconto): ${P.money(q.pixTotal)}`);
    return lines.join('\n');
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (__) { ok = false; }
      ta.remove();
      return ok;
    }
  }

  /* ---------- orçamento em PDF ---------- */

  function renderDialogSummary() {
    const q = lastQuote;
    const box = $('dlgSummary');
    if (!q) { box.textContent = ''; return; }
    const qty = q.quantity > 1 ? ` · ${q.quantity} peças de ${P.money(q.unitPrice)}` : '';
    box.innerHTML = '';
    const l1 = document.createElement('div');
    l1.innerHTML = 'Valor total: <strong></strong>';
    l1.querySelector('strong').textContent = `${P.money(q.total)}${qty}`;
    box.appendChild(l1);
    const l2 = document.createElement('div');
    if (q.pixPct > 0) {
      l2.innerHTML = 'No Pix: <strong class="dlg-pix"></strong>';
      l2.querySelector('strong').textContent = `${P.money(q.pixTotal)} (economia de ${P.money(q.pixSavings)})`;
    } else {
      l2.textContent = 'Sem desconto no Pix.';
    }
    box.appendChild(l2);
  }

  function openQuoteDialog() {
    if (!lastQuote) return;
    const s = loadQuoteSettings();
    $('qPix').value = s.pix;
    $('qValid').value = s.valid;
    $('qBusiness').value = s.business;
    $('qContact').value = s.contact;
    $('dlgNumber').textContent = String(Number(s.lastNumber || 0) + 1).padStart(4, '0');
    $('dlgError').hidden = true;
    $('qBusinessBox').open = !s.business;
    $('dlgEdit').hidden = false;
    $('dlgDone').hidden = true;
    $('quoteDialog').showModal();
    update();
    window.Orca3DPdf.preload();
    // no celular, abrir o teclado na hora cobre a janela; deixa a pessoa tocar no campo
    if (!isTouch()) $('qClient').focus();
  }

  /* foto do produto: colada, arrastada ou escolhida; vive só na memória até gerar o PDF */
  let photo = null;
  let photoToken = 0;

  function renderPhoto(message) {
    const img = $('photoPreview');
    img.hidden = !photo;
    if (photo) img.src = photo.dataUrl; else img.removeAttribute('src');
    $('photoMsg').textContent = message || (photo ? 'Foto adicionada ✓' : 'Adicionar foto');
    $('photoRemove').hidden = !photo;
  }

  function photoError(message) {
    $('photoError').textContent = message || '';
    $('photoError').hidden = !message;
  }

  function clearPhoto() {
    photoToken++;
    photo = null;
    photoError();
    renderPhoto();
    $('dlgGenerate').disabled = false;
  }

  async function setPhoto(file) {
    if (!file) return;
    const token = ++photoToken;
    photoError();
    renderPhoto('Carregando foto…');
    $('dlgGenerate').disabled = true; // não deixa gerar sem a foto que está entrando
    try {
      const ready = await window.Orca3DPdf.preparePhoto(file);
      if (token === photoToken) photo = ready;
    } catch (e) {
      if (token === photoToken) photoError(e.message);
    } finally {
      if (token === photoToken) { renderPhoto(); $('dlgGenerate').disabled = false; }
    }
  }

  /** Imagem da área de transferência (botões de colar); null se não houver. */
  async function readClipboardImage() {
    for (const item of await navigator.clipboard.read()) {
      const type = item.types.find(t => t.startsWith('image/'));
      if (type) return new File([await item.getType(type)], `print.${type.split('/')[1] || 'png'}`, { type });
    }
    return null;
  }

  const isTouch = () => window.matchMedia('(pointer: coarse)').matches;
  let lastPdf = null;

  /** Celular: depois de gerar, mostra "Enviar PDF" (WhatsApp, e-mail…) e "Abrir / salvar". */
  function showPdfDone(number, pdf) {
    lastPdf = pdf;
    const file = new File([pdf.blob], pdf.name, { type: 'application/pdf' });
    let canShareFile = false;
    try { canShareFile = Boolean(navigator.canShare && navigator.canShare({ files: [file] })); } catch (_) { canShareFile = false; }
    lastPdf.file = file;
    $('doneNumber').textContent = String(number).padStart(4, '0');
    $('doneFile').textContent = pdf.name;
    $('dlgShare').hidden = !canShareFile;
    $('dlgEdit').hidden = true;
    $('dlgDone').hidden = false;
    $('quoteDialog').scrollTop = 0;
  }

  async function sharePdf() {
    if (!lastPdf) return;
    try {
      await navigator.share({ files: [lastPdf.file], title: lastPdf.name.replace(/\.pdf$/, '') });
      track('pdf_compartilhado');
    } catch (e) {
      if (e && e.name === 'AbortError') return; // pessoa fechou o menu de compartilhar
      window.Orca3DPdf.saveBlob(lastPdf.blob, lastPdf.name);
    }
  }

  async function generatePdf() {
    const pix = P.parseNumber($('qPix').value || '0');
    const valid = P.parseNumber($('qValid').value || '7');
    const err = $('dlgError');
    if (!Number.isFinite(pix) || pix < 0 || pix >= 100) { err.textContent = 'O desconto do Pix precisa ser um número entre 0 e 99.'; err.hidden = false; $('qPix').focus(); return; }
    if (!(valid >= 1) || Math.round(valid) !== valid) { err.textContent = 'A validade precisa ser um número inteiro de dias, ex.: 7.'; err.hidden = false; $('qValid').focus(); return; }
    update();
    if (!lastQuote) { err.textContent = 'Preencha peso e tempo da impressão antes de emitir.'; err.hidden = false; return; }

    const settings = saveQuoteSettings({ pix: $('qPix').value.trim() || '0', valid: String(valid), business: $('qBusiness').value.trim(), contact: $('qContact').value.trim() });
    const number = Number(settings.lastNumber || 0) + 1;
    const btn = $('dlgGenerate');
    btn.disabled = true;
    btn.textContent = 'Gerando…';
    try {
      const mobile = isTouch();
      const pdf = await window.Orca3DPdf.createQuotePdf({
        number,
        issuedAt: new Date(),
        validDays: valid,
        client: $('qClient').value.trim(),
        description: $('qDescription').value.trim() || 'Impressão 3D',
        business: settings.business,
        contact: settings.contact,
        quote: lastQuote,
        photo,
      }, { download: !mobile });
      saveQuoteSettings({ lastNumber: number });
      track('pdf_gerado');
      $('qClient').value = '';
      $('qDescription').value = '';
      clearPhoto();
      if (mobile) showPdfDone(number, pdf);
      else $('quoteDialog').close();
      $('emitPdf').textContent = `PDF ${String(number).padStart(4, '0')} gerado ✓`;
      $('emitPdf').dataset.lastFile = pdf.name;
      clearTimeout(emitTimer);
      emitTimer = setTimeout(() => { $('emitPdf').textContent = 'Emitir orçamento em PDF'; }, 3500);
    } catch (e) {
      console.error(e);
      err.textContent = `Não consegui gerar o PDF: ${e.message || e}`;
      err.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Gerar PDF';
      update();
    }
  }

  /* ---------- eventos ---------- */

  function init() {
    for (const el of document.querySelectorAll('.fields small[id$="Hint"]')) HINTS[el.id.replace(/Hint$/, '')] = el.textContent;
    loadSettings();

    for (const id of ['grams', 'duration', 'quantity']) $(id).addEventListener('input', update);
    const step = delta => {
      const cur = P.parseNumber($('quantity').value);
      const base = Number.isFinite(cur) && cur >= 1 ? Math.round(cur) : 1;
      $('quantity').value = String(Math.max(1, base + delta));
      update();
    };
    $('qtyMinus').addEventListener('click', () => step(-1));
    $('qtyPlus').addEventListener('click', () => step(1));
    for (const id of COST_FIELDS) $(id).addEventListener('input', () => { saveSettings(); update(); });

    $('fileInput').addEventListener('change', e => loadFile(e.target.files[0]));

    const drop = $('dropzone');
    let dragDepth = 0;
    drop.addEventListener('dragenter', e => { e.preventDefault(); dragDepth++; drop.classList.add('dragging'); });
    drop.addEventListener('dragover', e => e.preventDefault());
    drop.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; drop.classList.remove('dragging'); } });
    drop.addEventListener('drop', e => {
      e.preventDefault();
      dragDepth = 0;
      drop.classList.remove('dragging');
      loadFile(e.dataTransfer.files[0]);
    });
    // soltar fora da área não deve abrir o arquivo no lugar da página
    window.addEventListener('dragover', e => e.preventDefault());
    window.addEventListener('drop', e => e.preventDefault());

    document.addEventListener('paste', e => {
      const items = [...(e.clipboardData ? e.clipboardData.items : [])];
      const fileItem = items.find(i => i.kind === 'file');
      if (!fileItem) return; // colar texto num campo continua normal
      if ($('quoteDialog').open) { // com a janela do orçamento aberta, a imagem é a foto do produto
        const textInField = e.target.matches && e.target.matches('input') && items.some(i => i.type === 'text/plain');
        if (textInField || $('dlgEdit').hidden) return;
        e.preventDefault();
        setPhoto(fileItem.getAsFile());
        return;
      }
      e.preventDefault();
      loadFile(fileItem.getAsFile());
    });

    $('clearPrint').addEventListener('click', () => {
      loadToken++;
      clearPrintData();
      resetDropzone();
      $('quantity').value = '1';
      countedQty = 1;
      setStatus('idle', 'A leitura automática preenche os campos abaixo.');
      update();
    });

    $('resetDefaults').addEventListener('click', () => {
      for (const key of COST_FIELDS) $(key).value = DEFAULTS[key];
      saveSettings();
      update();
    });

    $('emitPdf').addEventListener('click', openQuoteDialog);
    $('dlgCancel').addEventListener('click', () => $('quoteDialog').close());
    $('dlgClose').addEventListener('click', () => $('quoteDialog').close());
    $('dlgShare').addEventListener('click', sharePdf);
    $('dlgOpen').addEventListener('click', () => { if (lastPdf) window.Orca3DPdf.saveBlob(lastPdf.blob, lastPdf.name); });
    $('quoteDialog').addEventListener('click', event => {
      if (event.target === $('quoteDialog')) $('quoteDialog').close(); // toque fora da janela fecha
    });

    $('photoInput').addEventListener('change', e => {
      setPhoto(e.target.files[0]);
      e.target.value = ''; // permite escolher o mesmo arquivo de novo
    });
    $('photoRemove').addEventListener('click', clearPhoto);
    const dlg = $('quoteDialog');
    dlg.addEventListener('dragover', e => { e.preventDefault(); dlg.classList.add('dragging'); });
    dlg.addEventListener('dragleave', e => { if (!dlg.contains(e.relatedTarget)) dlg.classList.remove('dragging'); });
    dlg.addEventListener('drop', e => {
      dlg.classList.remove('dragging');
      const file = e.dataTransfer.files[0];
      if (!file || $('dlgEdit').hidden) return; // texto arrastado para um campo continua normal
      e.preventDefault();
      setPhoto(file);
    });

    // "Colar print copiado": lê a imagem da área de transferência (útil no celular, sem Ctrl + V)
    if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
      $('pasteBtn').hidden = false;
      $('pasteBtn').addEventListener('click', async () => {
        try {
          const file = await readClipboardImage();
          if (file) { loadFile(file); return; }
          setStatus('warn', 'Não há imagem copiada. Abra o print, toque em Copiar e depois aqui. Ou toque na área acima para escolher da galeria.');
        } catch (e) {
          setStatus('warn', 'O navegador não liberou a área de transferência. Toque na área acima para escolher o print da galeria.');
        }
      });
      $('photoPaste').hidden = false;
      $('photoPaste').addEventListener('click', async () => {
        try {
          const file = await readClipboardImage();
          if (file) setPhoto(file);
          else photoError('Não há imagem copiada. Copie a foto e tente de novo, ou escolha o arquivo acima.');
        } catch (_) {
          photoError('O navegador não liberou a área de transferência. Escolha a foto na área acima.');
        }
      });
    }
    $('quoteDialog').addEventListener('close', update);
    $('qPix').addEventListener('input', update);
    $('quoteForm').addEventListener('submit', e => { e.preventDefault(); generatePdf(); });

    $('copy').addEventListener('click', async () => {
      if (!lastQuote) return;
      const ok = await copyText(quoteText(lastQuote));
      if (ok) track('orcamento_copiado');
      $('copy').textContent = ok ? 'Copiado ✓' : 'Não consegui copiar';
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => { $('copy').textContent = 'Copiar orçamento'; }, 2000);
    });

    update();
  }

  init();
  window.Orca3DApp = { quoteText: () => (lastQuote ? quoteText(lastQuote) : '') };
})();
