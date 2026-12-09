// Testes do app instalável (PWA) e do uso no celular.
// Uso: PLAYWRIGHT_CORE=... node tests/pwa.cjs [url]
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const URL = process.argv[2] || 'http://localhost:4173/';
const FIX = path.join(__dirname, 'fixtures');
const SHOTS = process.env.SHOTS_DIR || '';
const UA = {
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  iphoneInstagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 357.0.0.25.101 (iPhone15,3; iOS 18_1; pt_BR; pt; scale=3.00; 1290x2796)',
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
};

function findChrome() {
  const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  const dir = fs.readdirSync(base).filter(d => d.startsWith('chromium_headless_shell')).sort().pop();
  return path.join(base, dir, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
}

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASSOU' : 'FALHOU'}  ${name}${detail ? `  ->  ${detail}` : ''}`);
  if (!ok) failures++;
}
const visible = (page, id) => page.evaluate(i => {
  const e = document.getElementById(i);
  return !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
}, id);

(async () => {
  const browser = await chromium.launch({ executablePath: findChrome() });
  const phone = (ua, extra = {}) => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: ua, ...extra });

  /* ---------- manifesto, ícones e modo offline ---------- */
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(URL);
    const manifestHref = await page.getAttribute('link[rel="manifest"]', 'href');
    const res = await page.request.get(new globalThis.URL(manifestHref, URL).href);
    const manifest = await res.json();
    const icons = [];
    for (const icon of manifest.icons) {
      const r = await page.request.get(new globalThis.URL(icon.src, URL).href);
      icons.push(`${icon.sizes}:${r.status()}`);
    }
    const apple = await page.request.get(new globalThis.URL(await page.getAttribute('link[rel="apple-touch-icon"]', 'href'), URL).href);
    check('manifesto válido (nome, standalone, ícones 192/512/maskable)',
      res.ok() && manifest.short_name === 'Orça3D' && manifest.display === 'standalone' && icons.every(i => i.endsWith(':200')) && manifest.icons.some(i => i.purpose === 'maskable'),
      `${res.headers()['content-type']} · ${icons.join(' ')}`);
    check('ícone da tela inicial do iPhone (apple-touch-icon 180 px)', apple.ok() && apple.headers()['content-type'].includes('png'));

    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller || navigator.serviceWorker.ready, null, { timeout: 15000 });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
    check('modo offline instalado (service worker ativo)', controlled);

    await ctx.setOffline(true);
    await page.reload();
    const title = await page.title();
    await page.fill('#grams', '49');
    await page.fill('#duration', '3h 30m');
    const price = (await page.textContent('#salePrice')).replace(/\u00a0/g, ' ');
    check('sem internet: o app abre e calcula', title.includes('Orça3D') && price === 'R$ 31,40', `${title} · ${price}`);
    await ctx.setOffline(false);
    await ctx.close();
  }

  /* ---------- iPhone (Safari): botão, banner e passo a passo ---------- */
  {
    const ctx = await phone(UA.iphoneSafari);
    const page = await ctx.newPage();
    await page.goto(URL);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    check('iPhone: botão "Instalar app" no topo', await visible(page, 'installBtn'));
    check('iPhone: aviso "Use como app" aparece embaixo', await visible(page, 'installBanner'));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'pwa-iphone-banner.png') });
    await page.click('#bannerInstall');
    await page.waitForTimeout(350);
    const iosSteps = await visible(page, 'stepsIos');
    const androidSteps = await visible(page, 'stepsAndroid');
    const where = await page.textContent('#iosShareWhere');
    check('iPhone: abre o passo a passo do Safari (Compartilhar > Adicionar à Tela de Início)', iosSteps && !androidSteps && /Safari/.test(where), where);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'pwa-iphone-passos.png') });
    await page.click('#installClose');
    await page.reload();
    check('iPhone: depois de ver as instruções o aviso não volta (o botão do topo continua)', !(await visible(page, 'installBanner')) && await visible(page, 'installBtn'));
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.click('#bannerClose');
    await page.reload();
    check('iPhone: "✕" (agora não) esconde o aviso de vez', !(await visible(page, 'installBanner')) && await visible(page, 'installBtn'));

    // colar print pelo botão (área de transferência simulada)
    const png = fs.readFileSync(path.join(FIX, 'print-makerworld-perfil.png')).toString('base64');
    await page.evaluate(b64 => {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      navigator.clipboard.read = async () => [{ types: ['image/png'], getType: async () => new Blob([bytes], { type: 'image/png' }) }];
    }, png);
    await page.click('#pasteBtn');
    await page.waitForTimeout(100);
    await page.waitForFunction(() => document.getElementById('status').dataset.tone !== 'busy', null, { timeout: 120000 });
    const g = await page.inputValue('#grams');
    const t = await page.inputValue('#duration');
    check('iPhone: botão "Colar print copiado" lê o print', g === '49' && t === '3h 30m', `${g} · ${t}`);

    // PDF no celular: tela "pronto" com Enviar (WhatsApp...) e Abrir
    await page.evaluate(() => {
      window.__shared = null;
      navigator.canShare = data => Boolean(data && data.files && data.files.length);
      navigator.share = async data => { window.__shared = data.files.map(f => `${f.name}:${f.type}:${f.size}`); };
    });
    await page.click('#emitPdf');
    await page.waitForTimeout(300);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'pwa-iphone-gaveta.png') });
    const genBox = await page.evaluate(() => { const r = document.getElementById('dlgGenerate').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: innerHeight }; });
    check('iPhone: botão "Gerar PDF" visível na gaveta sem rolar', genBox.bottom <= genBox.h && genBox.top > 0, JSON.stringify(genBox));
    await page.fill('#qClient', 'Maria Souza');
    let downloaded = false;
    page.once('download', () => { downloaded = true; });
    await page.click('#dlgGenerate');
    await page.waitForTimeout(800);
    const done = await visible(page, 'dlgDone');
    const shareBtn = await visible(page, 'dlgShare');
    check('iPhone: depois de gerar mostra "Orçamento pronto" com Enviar PDF (sem baixar sozinho)', done && shareBtn && !downloaded, `pronto=${done} enviar=${shareBtn} baixou=${downloaded}`);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'pwa-iphone-pronto.png') });
    await page.click('#dlgShare');
    await page.waitForTimeout(200);
    const shared = await page.evaluate(() => window.__shared);
    check('iPhone: "Enviar PDF" manda o arquivo para o menu de compartilhar', !!shared && /^Orcamento-0001-Maria-Souza\.pdf:application\/pdf:\d{4,}$/.test(shared[0]), JSON.stringify(shared));
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }).catch(() => null), page.click('#dlgOpen')]);
    check('iPhone: "Abrir / salvar PDF" entrega o arquivo', !!dl && dl.suggestedFilename() === 'Orcamento-0001-Maria-Souza.pdf', dl && dl.suggestedFilename());
    await page.click('#dlgClose');
    check('iPhone: "Fechar" fecha a gaveta', !(await page.evaluate(() => document.getElementById('quoteDialog').open)));
    await ctx.close();
  }

  /* ---------- iPhone: Chrome e dentro do Instagram ---------- */
  {
    const ctx = await phone(UA.iphoneChrome);
    const page = await ctx.newPage();
    await page.goto(URL);
    await page.click('#installBtn');
    await page.waitForTimeout(300);
    const where = await page.textContent('#iosShareWhere');
    check('iPhone com Chrome: explica onde fica o Compartilhar no Chrome', /ao lado do endereço/.test(where), where);
    await ctx.close();

    const ctx2 = await phone(UA.iphoneInstagram);
    const page2 = await ctx2.newPage();
    await page2.goto(URL);
    await page2.click('#installBtn');
    await page2.waitForTimeout(300);
    check('Aberto dentro do Instagram: avisa para abrir no Safari', await visible(page2, 'installInApp'));
    await ctx2.close();
  }

  /* ---------- já instalado (aberto pela tela inicial) ---------- */
  {
    const ctx = await phone(UA.iphoneSafari);
    await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }));
    const page = await ctx.newPage();
    await page.goto(URL);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    const heroHidden = await page.evaluate(() => getComputedStyle(document.querySelector('.hero')).display === 'none');
    check('Aberto como app: some botão/aviso de instalar e o título grande', !(await visible(page, 'installBtn')) && !(await visible(page, 'installBanner')) && heroHidden);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'pwa-iphone-app.png') });
    await ctx.close();
  }

  /* ---------- Android: pedido de instalação do próprio navegador ---------- */
  {
    const ctx = await phone(UA.android);
    const page = await ctx.newPage();
    await page.goto(URL);
    await page.evaluate(() => {
      window.__prompted = false;
      const ev = new Event('beforeinstallprompt', { cancelable: true });
      ev.prompt = () => { window.__prompted = true; };
      ev.userChoice = Promise.resolve({ outcome: 'accepted' });
      window.dispatchEvent(ev);
    });
    await page.click('#installBtn');
    await page.waitForTimeout(200);
    const prompted = await page.evaluate(() => window.__prompted);
    check('Android: "Instalar app" abre a instalação do próprio Chrome', prompted);
    await ctx.close();

    const ctx2 = await phone(UA.android);
    const page2 = await ctx2.newPage();
    await page2.goto(URL);
    await page2.click('#installBtn');
    await page2.waitForTimeout(300);
    check('Android sem pedido automático: mostra o passo a passo do menu ⋮', await visible(page2, 'stepsAndroid') && !(await visible(page2, 'stepsIos')));
    await ctx2.close();
  }

  /* ---------- computador: nada de aviso de instalação ---------- */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(URL);
    check('Computador: sem aviso de instalação e sem botão (até o Chrome oferecer)', !(await visible(page, 'installBanner')) && !(await visible(page, 'installBtn')));
    await ctx.close();
  }

  await browser.close();
  console.log(failures ? `\n${failures} teste(s) falharam` : '\nTodos os testes passaram');
  process.exit(failures ? 1 : 0);
})().catch(err => { console.error(err); process.exit(1); });
