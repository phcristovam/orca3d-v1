/*
 * Orça3D · PDF do orçamento para o CLIENTE.
 * Mostra só preço, quantidade e o valor no Pix. Custos internos e lucro NÃO entram.
 * Usa o jsPDF que fica em js/vendor (funciona sem internet).
 */
(function () {
  'use strict';
  const P = window.Orca3D;
  const JSPDF_URL = 'js/vendor/jspdf.umd.min.js';

  // paleta: Branco Espuma (60%), Verde Abissal (30%), Vermelho Salva-vidas (10%)
  const C = {
    deep: [11, 74, 69],         // Verde Abissal #0B4A45
    mint: [169, 194, 190],      // texto suave sobre o verde
    mintSoft: [228, 238, 236],  // caixa do Pix
    coral: [217, 45, 36],       // Vermelho Salva-vidas #D92D24
    ink: [20, 35, 33],
    muted: [104, 118, 114],
    line: [220, 227, 223],
    soft: [242, 244, 241],      // Branco Espuma #F2F4F1
  };

  let loading = null;
  function loadJsPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    if (!loading) {
      loading = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = JSPDF_URL;
        s.onload = () => resolve(window.jspdf.jsPDF);
        s.onerror = () => { loading = null; s.remove(); reject(new Error('Não consegui carregar o gerador de PDF.')); };
        document.head.appendChild(s);
      });
    }
    return loading;
  }

  const pad = (n, size = 4) => String(n).padStart(size, '0');
  const dateBR = d => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

  /** Nome de arquivo sem acento nem caractere proibido no Windows. */
  function fileName(number, client) {
    const slug = String(client || '')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return `Orcamento-${pad(number)}${slug ? `-${slug}` : ''}.pdf`;
  }

  const PHOTO_MAX_PX = 1400; // nítido no tamanho impresso sem deixar o PDF pesado

  /**
   * Prepara a foto do produto: corrige a rotação do celular, reduz e converte para JPEG
   * (fundo branco no lugar da transparência). Devolve { dataUrl, width, height }.
   */
  async function preparePhoto(blob) {
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Não consegui abrir essa imagem. Use JPG, PNG ou WebP.'));
        img.src = url;
      });
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (!w || !h) throw new Error('Não consegui abrir essa imagem. Use JPG, PNG ou WebP.');
      const scale = Math.min(1, PHOTO_MAX_PX / Math.max(w, h));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return { dataUrl: canvas.toDataURL('image/jpeg', 0.88), width: canvas.width, height: canvas.height };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /**
   * data: { number, issuedAt (Date), validDays, client, description, business, contact, quote, photo }
   * photo: opcional, resultado de preparePhoto; fica à esquerda dos totais
   * quote: resultado de Orca3D.calcQuote (usa total, unitPrice, quantity, pixPct, pixTotal, pixSavings)
   */
  function draw(jsPDF, data) {
    const q = data.quote;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const W = 210;
    const M = 18;
    const R = W - M;
    const set = (rgb, kind = 'text') => {
      if (kind === 'text') doc.setTextColor(...rgb);
      else if (kind === 'fill') doc.setFillColor(...rgb);
      else doc.setDrawColor(...rgb);
    };
    const text = (str, x, y, opts = {}) => {
      doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
      doc.setFontSize(opts.size || 10);
      set(opts.color || C.ink);
      doc.text(String(str), x, y, { align: opts.align || 'left', baseline: 'alphabetic', maxWidth: opts.maxWidth });
    };

    const issued = data.issuedAt || new Date();
    const validUntil = new Date(issued.getTime() + Math.max(1, data.validDays || 7) * 86400000);
    const business = (data.business || '').trim();
    const contact = (data.contact || '').trim();

    doc.setProperties({
      title: `Orçamento ${pad(data.number)}${data.client ? ` · ${data.client}` : ''}`,
      subject: 'Orçamento de impressão 3D',
      creator: 'Orça3D',
    });

    /* ---------- faixa do topo ---------- */
    set(C.deep, 'fill');
    doc.rect(0, 0, W, 46, 'F');
    text(business || 'Orçamento de impressão 3D', M, 21, { size: business ? 22 : 19, bold: true, color: [255, 255, 255], maxWidth: 110 });
    text('Personalizados sob medida', M, 29, { size: 10, color: C.mint });
    if (contact) text(contact, M, 36, { size: 9, color: [167, 223, 207], maxWidth: 110 });

    text('ORÇAMENTO', R, 17, { size: 8.5, bold: true, color: C.mint, align: 'right' });
    text(`Nº ${pad(data.number)}`, R, 27, { size: 20, bold: true, color: [255, 255, 255], align: 'right' });
    text(`Emitido em ${dateBR(issued)}`, R, 35, { size: 9, color: [167, 223, 207], align: 'right' });

    /* ---------- cliente e validade ---------- */
    let y = 62;
    text('CLIENTE', M, y, { size: 8, bold: true, color: C.coral });
    text('VALIDADE', 128, y, { size: 8, bold: true, color: C.coral });
    y += 7;
    text(data.client || 'Não informado', M, y, { size: 12, bold: true, color: data.client ? C.ink : C.muted, maxWidth: 100 });
    text(`Até ${dateBR(validUntil)}`, 128, y, { size: 12, bold: true });
    text(`${data.validDays} dia${data.validDays === 1 ? '' : 's'} a partir da emissão`, 128, y + 5.5, { size: 8.5, color: C.muted });

    /* ---------- tabela do item ---------- */
    y = 90;
    const cQty = 128;
    const cUnit = 160;
    set(C.soft, 'fill');
    doc.roundedRect(M, y - 6, R - M, 10, 4, 4, 'F');
    text('DESCRIÇÃO', M + 4, y, { size: 8, bold: true, color: C.muted });
    text('QTD.', cQty, y, { size: 8, bold: true, color: C.muted, align: 'center' });
    text('VALOR UNIT.', cUnit, y, { size: 8, bold: true, color: C.muted, align: 'right' });
    text('TOTAL', R - 4, y, { size: 8, bold: true, color: C.muted, align: 'right' });

    y += 13;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    const descLines = doc.splitTextToSize(data.description || 'Impressão 3D', cQty - M - 20);
    set(C.ink);
    doc.text(descLines, M + 4, y);
    text(String(q.quantity), cQty, y, { size: 11 });
    text(P.money(q.unitPrice), cUnit, y, { size: 11, align: 'right' });
    text(P.money(q.total), R - 4, y, { size: 11, bold: true, align: 'right' });

    y += (descLines.length - 1) * 5 + 9;
    set(C.line, 'draw');
    doc.setLineWidth(0.3);
    doc.line(M, y, R, y);

    /* ---------- foto do produto (à esquerda dos totais) ---------- */
    let photoBottom = 0;
    if (data.photo) {
      const top = y + 7;
      const maxW = 82;
      const maxH = Math.max(30, Math.min(76, 220 - top)); // deixa espaço para condições e rodapé
      const k = Math.min(maxW / data.photo.width, maxH / data.photo.height);
      const w = data.photo.width * k;
      const h = data.photo.height * k;
      const r = Math.min(7, w / 4, h / 4);
      doc.saveGraphicsState();
      doc.roundedRect(M, top, w, h, r, r, null); // só o contorno, para recortar os cantos
      doc.clip();
      doc.discardPath();
      doc.addImage(data.photo.dataUrl, 'JPEG', M, top, w, h);
      doc.restoreGraphicsState();
      set(C.line, 'draw');
      doc.setLineWidth(0.3);
      doc.roundedRect(M, top, w, h, r, r, 'S');
      photoBottom = top + h;
    }

    /* ---------- totais ---------- */
    y += 12;
    const boxX = 112;
    text('Valor total', boxX, y, { size: 10, color: C.muted });
    text(P.money(q.total), R - 5, y, { size: 12, bold: true, align: 'right' });

    if (q.pixPct > 0) {
      y += 8;
      set(C.mintSoft, 'fill');
      set(C.deep, 'draw');
      doc.setLineWidth(0.5);
      doc.roundedRect(boxX - 5, y, R - boxX + 5, 30, 6, 6, 'FD');
      text(`PAGANDO NO PIX · ${P.formatNumber(q.pixPct, 2)}% DE DESCONTO`, boxX, y + 8, { size: 8, bold: true, color: C.coral });
      text(P.money(q.pixTotal), R - 5, y + 20, { size: 22, bold: true, color: C.deep, align: 'right' });
      text(`Você economiza ${P.money(q.pixSavings)}`, boxX, y + 26, { size: 8.5, color: C.deep });
      y += 30;
    }

    /* ---------- condições ---------- */
    y = Math.max(y + 18, photoBottom + 14);
    text('CONDIÇÕES', M, y, { size: 8, bold: true, color: C.coral });
    const terms = [];
    if (q.pixPct > 0) {
      terms.push(`Pagamento via Pix: ${P.money(q.pixTotal)} (${P.formatNumber(q.pixPct, 2)}% de desconto já aplicado).`);
      terms.push(`Demais formas de pagamento: ${P.money(q.total)}.`);
    } else {
      terms.push(`Valor total: ${P.money(q.total)}.`);
    }
    terms.push(`Orçamento válido até ${dateBR(validUntil)}.`);
    terms.push('Valores em reais (R$).');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    set(C.ink);
    for (const line of terms) {
      y += 6.5;
      set(C.deep, 'fill');
      doc.circle(M + 1.2, y - 1.2, 0.8, 'F');
      doc.text(doc.splitTextToSize(line, R - M - 6), M + 5, y);
    }

    /* ---------- rodapé ---------- */
    set(C.line, 'draw');
    doc.setLineWidth(0.3);
    doc.line(M, 279, R, 279);
    const foot = [business, contact].filter(Boolean).join(' · ');
    text(foot || 'Orçamento de impressão 3D', M, 285, { size: 8.5, color: C.muted, maxWidth: 130 });
    text('Gerado com Orça3D', R, 285, { size: 8.5, color: C.muted, align: 'right' });
    return doc;
  }

  /**
   * Gera o PDF. options.download = true baixa na hora (computador).
   * Sempre devolve { name, blob } para compartilhar ou abrir depois (celular).
   */
  async function createQuotePdf(data, options = {}) {
    const jsPDF = await loadJsPdf();
    const doc = draw(jsPDF, data);
    const name = fileName(data.number, data.client);
    const blob = doc.output('blob');
    if (options.download !== false) saveBlob(blob, name);
    return { name, blob };
  }

  /** Baixa (ou abre, no iPhone) um arquivo gerado no navegador. */
  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /** Carrega o gerador antes do clique (no celular o compartilhamento precisa ser rápido). */
  function preload() { return loadJsPdf().catch(() => {}); }

  window.Orca3DPdf = { createQuotePdf, saveBlob, preload, preparePhoto, fileName };
})();
