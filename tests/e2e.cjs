// Teste ponta a ponta no navegador (Chromium headless via playwright-core).
// Uso: node tests/e2e.cjs [url]   (padrão http://localhost:4173/)
// Precisa do playwright-core: defina PLAYWRIGHT_CORE com o caminho, ou tenha-o instalado.
const fs = require('fs');
const path = require('path');

const pwPath = process.env.PLAYWRIGHT_CORE || 'playwright-core';
const { chromium } = require(pwPath);
const URL = process.argv[2] || 'http://localhost:4173/';
const FIX = path.join(__dirname, 'fixtures');
const SHOTS = process.env.SHOTS_DIR || '';

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  if (!fs.existsSync(base)) return undefined;
  const dir = fs.readdirSync(base).filter(d => d.startsWith('chromium_headless_shell')).sort().pop();
  return dir ? path.join(base, dir, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe') : undefined;
}

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASSOU' : 'FALHOU'}  ${name}${detail ? `  ->  ${detail}` : ''}`);
  if (!ok) failures++;
}

(async () => {
  const browser = await chromium.launch({ executablePath: findChrome() });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new globalThis.URL(URL).origin });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  const state = () => page.evaluate(() => JSON.parse(JSON.stringify({
    grams: document.getElementById('grams').value,
    duration: document.getElementById('duration').value,
    status: document.getElementById('status').textContent,
    tone: document.getElementById('status').dataset.tone,
    price: document.getElementById('resultBody').hidden ? null : document.getElementById('salePrice').textContent,
    unit: document.getElementById('unitPrice').hidden ? null : document.getElementById('unitPrice').textContent,
    empty: document.getElementById('emptyMsg').textContent,
    plates: [...document.querySelectorAll('.plate-btn')].map(b => b.textContent),
  }).replace(/\u00a0/g, ' ')));
  const waitIdle = () => page.waitForFunction(() => document.getElementById('status').dataset.tone !== 'busy', null, { timeout: 180000 });
  const upload = async file => { await page.setInputFiles('#fileInput', path.join(FIX, file)); await page.waitForTimeout(50); await waitIdle(); return state(); };
  const type = async (id, value) => { await page.fill(`#${id}`, value); return state(); };

  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  let s = await state();
  check('página abre sem resultado e sem erros', s.price === null && errors.length === 0, errors.join(' | '));
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'desktop-vazio.png'), fullPage: true });

  // prints (OCR)
  const prints = [
    ['print-bambu-ptbr-escuro.png', '36,71', '1h 52m'],
    ['print-bambu-en-claro.png', '40,02', '3h 11m'],
    ['print-bambu-2-placas.png', '23,63', '1h 04m'],      // resumo de todas as placas, 2 filamentos
    ['print-curto-45min.png', '3,62', '45m'],
    ['print-makerworld-perfil.png', '49', '3h 30m'],      // print real do usuário
    ['print-makerworld-perfil-125.png', '49', '3h 30m'],  // zoom 125% do Windows
    ['print-makerworld-perfil-150.png', '49', '3h 30m'],  // zoom 150% do Windows
    ['print-makerworld-12h.png', '132', '12h 24m'],
    ['print-makerworld-curto.png', '9', '48m'],
    ['print-makerworld-inteiro.png', '86', '7h 00m'],
  ];
  for (const [file, g, t] of prints) {
    const t0 = Date.now();
    s = await upload(file);
    check(`print ${file}`, s.grams === g && s.duration === t && s.tone === 'ok' && !!s.price,
      `${((Date.now() - t0) / 1000).toFixed(1)}s · ${s.grams} g · ${s.duration} · ${s.price} · "${s.status}"`);
  }
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'desktop-print.png'), fullPage: true });

  // colar o print com Ctrl + V (o jeito mais comum de uso)
  await page.click('#clearPrint');
  const png = fs.readFileSync(path.join(FIX, 'print-makerworld-perfil.png')).toString('base64');
  await page.evaluate(async b64 => {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], 'image.png', { type: 'image/png' }));
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
  }, png);
  await page.waitForTimeout(50);
  await waitIdle();
  s = await state();
  check('colar print do MakerWorld com Ctrl + V', s.grams === '49' && s.duration === '3h 30m' && !!s.price, `${s.grams} · ${s.duration} · ${s.price}`);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'desktop-makerworld.png'), fullPage: true });

  // se o ponto sumir mesmo assim, avisa e oferece a correção
  s = await upload('print-makerworld-sem-ponto.png');
  const fixBtn = await page.evaluate(() => { const b = document.getElementById('statusFix'); return b.hidden ? null : b.textContent; });
  check('tempo suspeito (35 h para 49 g) gera aviso com botão', s.tone === 'warn' && fixBtn === 'Usar 3 h 30 min', `${s.duration} · botão "${fixBtn}" · "${s.status.slice(0, 80)}..."`);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'desktop-aviso.png'), fullPage: true });
  if (fixBtn) {
    await page.click('#statusFix');
    s = await state();
    const hidden = await page.evaluate(() => document.getElementById('statusFix').hidden);
    check('botão corrige o tempo e some', s.duration === '3h 30m' && s.tone === 'ok' && hidden, `${s.duration} · "${s.status}"`);
  }

  // arquivos fatiados
  s = await upload('bambu.gcode');
  check('G-code Bambu', s.grams === '36,71' && s.duration === '1h 52m' && s.price === 'R$ 23,09', `${s.grams} · ${s.duration} · ${s.price}`);
  s = await upload('prusa.gcode');
  check('G-code Prusa (2 filamentos, 1 dia)', s.grams === '21,87' && s.duration === '26h 03m', `${s.grams} · ${s.duration} · ${s.price}`);
  s = await upload('cura.gcode');
  check('G-code Cura (peso estimado)', s.grams === '36,82' && s.duration === '1h 52m' && /estimado/.test(s.status), `${s.grams} · ${s.duration} · "${s.status}"`);
  s = await upload('projeto.gcode.3mf');
  check('.gcode.3mf com 2 placas', s.grams === '36,71' && s.duration === '1h 52m' && s.plates.length === 3, `${s.plates.join(' | ')}`);
  await page.click('.plate-btn[data-key="1"]');
  s = await state();
  check('troca para a placa 2', s.grams === '3,62' && s.duration === '45m', `${s.grams} · ${s.duration}`);
  await page.click('.plate-btn[data-key="all"]');
  s = await state();
  check('soma de todas as placas', s.grams === '40,33' && s.duration === '2h 38m', `${s.grams} · ${s.duration}`);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'desktop-3mf.png'), fullPage: true });

  s = await upload('projeto-nao-fatiado.3mf');
  check('3MF não fatiado avisa e NÃO mostra preço antigo', s.tone === 'error' && s.price === null && /não foi fatiado/.test(s.status), `"${s.status}"`);

  fs.writeFileSync(path.join(require('os').tmpdir(), 'orca-modelo.stl'), 'solid x\nendsolid x\n');
  await page.setInputFiles('#fileInput', path.join(require('os').tmpdir(), 'orca-modelo.stl'));
  await waitIdle();
  s = await state();
  check('STL sem fatiar avisa', s.tone === 'error' && /sem fatiar/.test(s.status), `"${s.status}"`);

  // digitação manual
  await page.click('#clearPrint');
  await type('grams', '10');
  for (const [t, expect] of [['45m', '= 45 min'], ['1:30', '= 1 h 30 min'], ['2', '= 2 h 00 min'], ['2h 35m', '= 2 h 35 min']]) {
    s = await type('duration', t);
    const hint = await page.textContent('#durationHint');
    check(`tempo digitado "${t}"`, !!s.price && hint === expect, `${hint} · ${s.price}`);
  }
  s = await type('duration', 'abc');
  const bad = await page.getAttribute('#duration', 'aria-invalid');
  check('tempo inválido fica vermelho e esconde o preço', bad === 'true' && s.price === null, s.empty);
  await type('duration', '1h52m');
  s = await type('grams', '36,71');
  check('peso com vírgula + padrões = R$ 23,09 (mesma conta da versão antiga)', s.price === 'R$ 23,09', s.price);

  // custos opcionais + quantidade
  await page.click('#advanced summary');
  await type('machine', '1');
  await type('failure', '10');
  await type('extras', '2,50');
  s = await type('quantity', '4');
  check('custos opcionais e preço por peça', !!s.unit && s.price !== 'R$ 23,09', `${s.price} · ${s.unit}`);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'desktop-completo.png'), fullPage: true });

  await page.click('#copy');
  await page.waitForTimeout(200);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  check('copiar orçamento traz o detalhamento', /Preço sugerido/.test(copied) && /Por peça \(4 peças\)/.test(copied) && /Extras/.test(copied), copied.replace(/\n/g, ' / '));

  // custos salvos
  await page.reload();
  const saved = await page.evaluate(() => ['machine', 'failure', 'extras'].map(id => document.getElementById(id).value).join('|'));
  const advOpen = await page.evaluate(() => document.getElementById('advanced').open);
  check('custos continuam salvos depois de recarregar', saved === '1|10|2,50' && advOpen, saved);
  await page.click('#resetDefaults');
  const reset = await page.evaluate(() => ['filament', 'kwh', 'watts', 'margin', 'machine'].map(id => document.getElementById(id).value).join('|'));
  check('restaurar padrões', reset === '100|0,95|100|500|0', reset);

  // orçamento em PDF (o print do MakerWorld: 49 g, 3,5 h -> R$ 31,40; Pix 5% -> R$ 29,83)
  await type('grams', '49');
  s = await type('duration', '3h 30m');
  const pixLine = await page.evaluate(() => document.getElementById('pixLine').hidden ? null : document.getElementById('pixLine').textContent.replace(/\u00a0/g, ' '));
  check('resultado mostra o preço no Pix com 5%', s.price === 'R$ 31,40' && /R\$ 29,83/.test(pixLine || '') && /5% de desconto/.test(pixLine || ''), pixLine);
  await page.click('#emitPdf');
  const dlgOpen = await page.evaluate(() => document.getElementById('quoteDialog').open);
  const dlgPix = await page.inputValue('#qPix');
  check('botão abre a janela do orçamento com Pix 5%', dlgOpen && dlgPix === '5', `aberta=${dlgOpen} pix=${dlgPix}`);
  await page.fill('#qClient', 'Maria Souza');
  await page.fill('#qDescription', 'Dragão articulado em PLA preto');
  await page.fill('#qBusiness', 'Layer Studio');
  await page.fill('#qContact', 'WhatsApp (27) 99999-9999 · @layerstudio');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'dialogo.png') });
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#dlgGenerate')]);
  const pdfName = download.suggestedFilename();
  const outDir = SHOTS || require('os').tmpdir();
  await download.saveAs(path.join(outDir, pdfName));
  const pdfBytes = fs.readFileSync(path.join(outDir, pdfName));
  check('gera o PDF com nome numerado', pdfName === 'Orcamento-0001-Maria-Souza.pdf' && pdfBytes.slice(0, 5).toString() === '%PDF-', `${pdfName} · ${pdfBytes.length} bytes`);
  const closed = await page.evaluate(() => !document.getElementById('quoteDialog').open);
  check('janela fecha depois de gerar', closed);
  await page.click('#emitPdf');
  const next = await page.textContent('#dlgNumber');
  const kept = await page.inputValue('#qBusiness');
  check('próximo orçamento é o 0002 e lembra o nome do negócio', next === '0002' && kept === 'Layer Studio', `${next} · ${kept}`);
  await page.fill('#qPix', '10');
  const sum10 = (await page.textContent('#dlgSummary')).replace(/\u00a0/g, ' ');
  check('mudar o desconto atualiza o resumo', /R\$ 28,26/.test(sum10), sum10);
  await page.fill('#qPix', '5');
  await page.click('#dlgCancel');

  // segundo PDF: 3 peças, descrição longa, sem nome do negócio
  await type('quantity', '3');
  await page.click('#emitPdf');
  await page.evaluate(() => { document.getElementById('qBusinessBox').open = true; });
  await page.fill('#qClient', 'João Pedro de Oliveira Gonçalves');
  await page.fill('#qDescription', 'Kit de 3 vasos geométricos com acabamento fosco, PLA branco, tamanho médio (12 cm de altura)');
  await page.fill('#qBusiness', '');
  await page.fill('#qContact', '');
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('#dlgGenerate')]);
  await dl2.saveAs(path.join(outDir, dl2.suggestedFilename()));
  check('segundo PDF numerado 0002', dl2.suggestedFilename() === 'Orcamento-0002-Joao-Pedro-de-Oliveira-Goncalves.pdf', dl2.suggestedFilename());
  await type('quantity', '1');

  // foto do produto no PDF: colar, trocar, remover, arquivo inválido
  const hasImage = file => /\/Subtype\s*\/Image/.test(fs.readFileSync(file).toString('latin1'));
  check('PDF sem foto não leva imagem', !hasImage(path.join(outDir, dl2.suggestedFilename())));
  const photoReady = () => page.waitForFunction(() => !document.getElementById('photoPreview').hidden && !document.getElementById('dlgGenerate').disabled);
  const sendPhoto = (kind, w, h) => page.evaluate(async ([k, cw, ch]) => {
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const x = c.getContext('2d');
    x.fillStyle = '#d98324'; x.fillRect(cw * 0.1, ch * 0.1, cw * 0.8, ch * 0.8); // bordas transparentes
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], 'produto.png', { type: 'image/png' }));
    if (k === 'paste') document.getElementById('qClient').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    else document.getElementById('photoDrop').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, [kind, w, h]);
  const before = await state();
  await page.click('#emitPdf');
  await sendPhoto('paste', 3000, 2000);
  await photoReady();
  s = await state();
  check('colar com a janela aberta vira foto e não mexe no print', s.grams === before.grams && s.duration === before.duration && s.status === before.status, `${s.grams} · ${s.duration}`);
  const size = await page.evaluate(() => { const i = document.getElementById('photoPreview'); return `${i.naturalWidth}x${i.naturalHeight}`; });
  check('foto grande é reduzida', size === '1400x933', size);
  await page.click('#photoRemove');
  check('remover foto', await page.evaluate(() => document.getElementById('photoPreview').hidden));
  await page.setInputFiles('#photoInput', path.join(FIX, 'bambu.gcode'));
  await page.waitForFunction(() => !document.getElementById('photoError').hidden);
  check('arquivo que não é imagem avisa', /Não consegui abrir/.test(await page.textContent('#photoError')));
  await page.setInputFiles('#photoInput', path.join(FIX, 'print-makerworld-perfil.png'));
  await photoReady();
  await sendPhoto('drop', 900, 1200);
  await page.waitForFunction(() => document.getElementById('photoPreview').naturalHeight === 1200);
  await page.fill('#qClient', 'Foto Retrato');
  await page.fill('#qDescription', 'Kit de 3 vasos geométricos com acabamento fosco, PLA branco, tamanho médio (12 cm de altura)');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'dialogo-foto.png') });
  const [dl3] = await Promise.all([page.waitForEvent('download'), page.click('#dlgGenerate')]);
  const pdf3 = path.join(outDir, dl3.suggestedFilename());
  await dl3.saveAs(pdf3);
  check('PDF sai com a foto do produto', hasImage(pdf3), `${fs.statSync(pdf3).size} bytes`);
  const pdfText = fs.readFileSync(pdf3).toString('latin1');
  check('PDF não mostra peso nem tempo', /Personalizados sob medida/.test(pdfText) && !/de filamento|de impress|Peso e tempo/.test(pdfText.replace(/Or.amento de impress/g, '')));
  await page.click('#emitPdf');
  check('próximo orçamento começa sem foto', await page.evaluate(() => document.getElementById('photoPreview').hidden));
  await page.setInputFiles('#photoInput', path.join(FIX, 'print-makerworld-inteiro.png'));
  await photoReady();
  await page.fill('#qClient', 'Foto Paisagem');
  const [dl4] = await Promise.all([page.waitForEvent('download'), page.click('#dlgGenerate')]);
  await dl4.saveAs(path.join(outDir, dl4.suggestedFilename()));
  check('PDF com foto paisagem', hasImage(path.join(outDir, dl4.suggestedFilename())));

  // celular
  await page.setViewportSize({ width: 390, height: 844 });
  await upload('print-bambu-ptbr-escuro.png');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('celular sem rolagem lateral', overflow === 0, `sobra ${overflow}px`);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'mobile.png'), fullPage: true });

  check('nenhum erro de JavaScript no console', errors.length === 0, errors.join(' | '));
  await browser.close();
  console.log(failures ? `\n${failures} teste(s) falharam` : '\nTodos os testes passaram');
  process.exit(failures ? 1 : 0);
})().catch(err => { console.error(err); process.exit(1); });