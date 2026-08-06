const $ = id => document.getElementById(id);
const drop = $('dropzone');
const input = $('imageInput');
const preview = $('preview');
const status = $('ocrStatus');

function parseDuration(value) {
  const hours = (value.match(/(\d+(?:[.,]\d+)?)\s*h/i) || [])[1];
  const minutes = (value.match(/(\d+)\s*m/i) || [])[1];
  return hours || minutes
    ? parseFloat((hours || 0).replace(',', '.')) * 60 + parseInt(minutes || 0)
    : 0;
}

async function prepareImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = 3;
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width * scale;
  canvas.height = bitmap.height * scale;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const light = (pixels.data[i] + pixels.data[i + 1] + pixels.data[i + 2]) / 3;
    const value = light > 135 ? 0 : 255;
    pixels.data[i] = value;
    pixels.data[i + 1] = value;
    pixels.data[i + 2] = value;
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}

function extractGrams(rawText) {
  const text = rawText.replace(/,/g, '.');
  // O custo exibido pelo fatiador não entra no orçamento; só a gramatura da tabela importa.
  const costPosition = text.search(/custo(?:\s+total)?/i);
  const beforeCost = costPosition >= 0 ? text.slice(0, costPosition) : text;
  const materialArea = beforeCost.split(/tempos?\s+de\s+troca|estimativa\s+de\s+tempo/i)[0];
  const rows = materialArea.split(/\r?\n/).filter(Boolean);
  const totalRow = [...rows].reverse().find(row => /total/i.test(row) && /\d/.test(row));
  const searchArea = totalRow || materialArea;

  const decimals = [...searchArea.matchAll(/(\d{1,4}\.\d{1,2})\s*[gq9]\b/gi)]
    .map(match => parseFloat(match[1]));
  if (decimals.length) return Math.max(...decimals);

  const gramRows = searchArea.split(/\r?\n/).filter(row => /[gq9]\b/i.test(row));
  const rowDecimals = gramRows.flatMap(row => [...row.matchAll(/(\d{1,4}\.\d{1,2})/g)].map(match => parseFloat(match[1])));
  if (rowDecimals.length) return Math.max(...rowDecimals);

  const tableDecimals = [...searchArea.matchAll(/\b(\d{1,4}\.\d{1,2})\b/g)]
    .map(match => parseFloat(match[1]));
  if (tableDecimals.length) return Math.max(...tableDecimals);

  const compactNumbers = [...searchArea.matchAll(/\b(\d{3,6})\b/g)]
    .map(match => parseFloat(`${match[1].slice(0, -2)}.${match[1].slice(-2)}`))
    .filter(value => value > 0 && value < 5000);
  if (compactNumbers.length) return Math.max(...compactNumbers);

  const compact = [...searchArea.matchAll(/\b(\d{3,6})\s*[gq]\b/gi)];
  if (compact.length) {
    const values = compact.map(match => {
      const digits = match[1];
      return parseFloat(`${digits.slice(0, -2)}.${digits.slice(-2)}`);
    });
    return Math.max(...values);
  }
  return null;
}

function extractTime(text) {
  const total = text.match(/tempo\s*total\s*:\s*(\d+\s*h\s*\d*\s*m?)/i)
    || text.match(/^\s*total\s+(\d+\s*h\s*\d*\s*m?)\s*$/im);
  return total ? total[1].replace(/\s+/g, '') : null;
}

async function loadImage(file) {
  if (!file) return;
  preview.src = URL.createObjectURL(file);
  drop.classList.add('has-image');
  $('grams').value = '';
  $('duration').value = '';
  status.textContent = 'Preparando a imagem para leitura…';

  try {
    const processed = await prepareImage(file);
    const options = {
      tessedit_pageseg_mode: '6',
      preserve_interword_spaces: '1',
      logger: message => {
        if (message.status === 'recognizing text') {
          status.textContent = `Lendo peso e tempo… ${Math.round(message.progress * 100)}%`;
        }
      }
    };
    const [original, enhanced] = await Promise.all([
      Tesseract.recognize(file, 'por+eng', options),
      Tesseract.recognize(processed, 'por+eng', options)
    ]);
    const texts = [enhanced.data.text, original.data.text];
    const grams = texts.map(extractGrams).find(value => Number.isFinite(value));
    const time = texts.map(extractTime).find(Boolean);

    if (Number.isFinite(grams)) $('grams').value = grams.toFixed(2);
    if (time) $('duration').value = time;

    if (Number.isFinite(grams) && time) {
      status.textContent = `✓ Gramatura identificada: ${grams.toFixed(2).replace('.', ',')} g · ${time} (custo do fatiador ignorado)`;
      $('calculate').click();
    } else {
      status.textContent = Number.isFinite(grams)
        ? `Peso identificado: ${grams.toFixed(2).replace('.', ',')} g. Não encontrei o tempo total.`
        : 'Não consegui identificar um valor em gramas na tabela de filamento.';
    }
  } catch (error) {
    status.textContent = 'Não foi possível processar a imagem. Tente colar o print novamente.';
  }
}

input.onchange = event => loadImage(event.target.files[0]);
drop.ondragover = event => event.preventDefault();
drop.ondrop = event => { event.preventDefault(); loadImage(event.dataTransfer.files[0]); };
document.addEventListener('paste', event => {
  const image = [...event.clipboardData.items].find(item => item.type.startsWith('image/'));
  if (image) loadImage(image.getAsFile());
});

$('calculate').onclick = () => {
  const grams = parseFloat($('grams').value) || 0;
  const minutes = parseDuration($('duration').value || '0');
  const filament = parseFloat($('filament').value) || 0;
  const kwh = parseFloat($('kwh').value) || 0;
  const watts = parseFloat($('watts').value) || 0;
  const margin = parseFloat($('margin').value) || 0;
  if (!grams || !minutes) return;

  const material = grams / 1000 * filament;
  const energy = watts / 1000 * (minutes / 60) * kwh;
  const base = material + energy;
  const profit = base * margin / 100;
  const sale = base + profit;
  [['materialCost', material], ['energyCost', energy], ['baseCost', base], ['profitCost', profit]]
    .forEach(([id, value]) => $(id).textContent = money(value));
  $('salePrice').textContent = money(sale);
  $('formula').textContent = `Custo base de ${money(base)} + ${margin}% de margem de lucro.`;
  $('result').classList.remove('hidden');
  $('result').scrollIntoView({ behavior: 'smooth' });
};

function money(value) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

$('copy').onclick = async () => {
  await navigator.clipboard.writeText(`Orçamento de impressão 3D\nPreço sugerido: ${$('salePrice').textContent}`);
  $('copy').textContent = 'Copiado ✓';
};
