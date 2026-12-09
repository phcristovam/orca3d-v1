// Fotografa o Orça3D em vários aparelhos (com print do MakerWorld carregado) e mede rolagem lateral.
// Uso: node tests/shoot-devices.cjs <url> <pasta-saida> [prefixo]
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

const URL = process.argv[2] || 'http://localhost:4173/';
const OUT = process.argv[3] || '.';
const PREFIX = process.argv[4] || '';
const FIX = path.join(__dirname, 'fixtures');
const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const DEVICES = [
  { name: 'iphone-se', width: 320, height: 568, mobile: true },
  { name: 'iphone-15', width: 390, height: 844, mobile: true },
  { name: 'iphone-pro-max', width: 430, height: 932, mobile: true },
  { name: 'iphone-deitado', width: 844, height: 390, mobile: true },
  { name: 'ipad', width: 820, height: 1180, mobile: true },
  { name: 'desktop', width: 1440, height: 900, mobile: false },
];

function findChrome() {
  const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  const dir = fs.readdirSync(base).filter(d => d.startsWith('chromium_headless_shell')).sort().pop();
  return path.join(base, dir, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
}

(async () => {
  const browser = await chromium.launch({ executablePath: findChrome() });
  for (const d of DEVICES) {
    const ctx = await browser.newContext({
      viewport: { width: d.width, height: d.height }, deviceScaleFactor: 2,
      isMobile: d.mobile, hasTouch: d.mobile, userAgent: d.mobile ? IOS_UA : undefined,
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL);
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('orca3d.instalar.dispensado', '1'); });
    await page.reload();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, `${PREFIX}${d.name}-1-inicio.png`) });
    await page.setInputFiles('#fileInput', path.join(FIX, 'print-makerworld-perfil.png'));
    await page.waitForTimeout(50);
    await page.waitForFunction(() => document.getElementById('status').dataset.tone !== 'busy', null, { timeout: 120000 });
    await page.waitForTimeout(1300);
    await page.screenshot({ path: path.join(OUT, `${PREFIX}${d.name}-2-completo.png`), fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const culprits = overflow > 0 ? await page.evaluate(W => [...document.querySelectorAll('body *')]
      .filter(e => e.getBoundingClientRect().right > W + 1).slice(0, 5).map(e => `${e.tagName}.${e.className}#${e.id}`), d.width) : [];
    // janela do orçamento
    await page.click('#emitPdf');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, `${PREFIX}${d.name}-3-dialogo.png`) });
    const small = await page.evaluate(() => [...document.querySelectorAll('input, select, textarea')]
      .filter(e => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.id));
    const tiny = await page.evaluate(() => [...document.querySelectorAll('button, .plate-btn, summary')]
      .filter(e => e.offsetParent && e.getBoundingClientRect().height < 36).map(e => `${e.id || e.className || e.tagName}:${Math.round(e.getBoundingClientRect().height)}px`));
    console.log(`${d.name.padEnd(15)} ${d.width}x${d.height}  sobra lateral=${overflow}px ${culprits.join(' ')}  ` +
      `campos<16px=[${small}]  toque<36px=[${tiny.join(' ')}]  erros=${errors.length}`);
    await ctx.close();
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
