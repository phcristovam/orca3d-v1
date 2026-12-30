// Testes das funções puras. Rode com: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const P = require('../js/parsers.js');

const FIX = path.join(__dirname, 'fixtures');
const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} ≈ ${b}`);

test('parseNumber aceita vírgula, ponto e milhar', () => {
  assert.equal(P.parseNumber('36,71'), 36.71);
  assert.equal(P.parseNumber('36.71'), 36.71);
  assert.equal(P.parseNumber('1.234,56'), 1234.56);
  assert.equal(P.parseNumber('1,234.56'), 1234.56);
  assert.equal(P.parseNumber('R$ 100'), 100);
  assert.equal(P.parseNumber(' 0,95 '), 0.95);
  assert.ok(Number.isNaN(P.parseNumber('abc')));
  assert.ok(Number.isNaN(P.parseNumber('')));
});

test('parseDuration entende os formatos comuns', () => {
  const cases = {
    '2h 35m': 155, '1h52m': 112, '45m': 45, '45 min': 45, '45m26s': 45 + 26 / 60,
    '1d 2h 3m 4s': 1440 + 120 + 3 + 4 / 60, '2 horas e 30 minutos': 150, '3 hours 5 minutes': 185,
    '1:30': 90, '1:30:30': 90.5, '2': 120, '2,5': 150, '2.5h': 150, '90min': 90, '1h52min': 112,
  };
  for (const [input, expected] of Object.entries(cases)) near(P.parseDuration(input), expected);
  for (const bad of ['', 'abc', '2h abc', '12.34 m 36 g']) assert.equal(P.parseDuration(bad), null, bad);
});

test('formatDuration', () => {
  assert.equal(P.formatDuration(112.2), '1 h 52 min');
  assert.equal(P.formatDuration(45.4), '45 min');
  assert.equal(P.formatDuration(1563), '26 h 03 min');
  assert.equal(P.formatDuration(0), '');
});

test('G-code Bambu Studio', () => {
  const r = P.parseGcodeText(fs.readFileSync(path.join(FIX, 'bambu.gcode'), 'utf8'));
  assert.equal(r.slicer, 'Bambu Studio');
  assert.equal(r.grams, 36.71);
  near(r.minutes, 112 + 10 / 60);
});

test('G-code PrusaSlicer com 2 filamentos e mais de 1 dia', () => {
  const r = P.parseGcodeText(fs.readFileSync(path.join(FIX, 'prusa.gcode'), 'utf8'));
  assert.equal(r.grams, 21.87);
  near(r.minutes, 1440 + 123 + 4 / 60);
});

test('G-code Cura (só metros e segundos)', () => {
  const r = P.parseGcodeText(fs.readFileSync(path.join(FIX, 'cura.gcode'), 'utf8'));
  assert.equal(r.slicer, 'Cura');
  assert.equal(r.estimatedWeight, true);
  near(r.grams, 36.82, 0.05);
  assert.equal(r.minutes, 112);
});

test('slice_info.config com 2 placas', () => {
  const xml = `<config><plate><metadata key="index" value="1"/><metadata key="prediction" value="6730"/>
    <metadata key="weight" value="36.71"/><filament id="1" used_g="36.71"/></plate>
    <plate><metadata key="index" value="2"/><metadata key="prediction" value="2726"/><metadata key="weight" value="0"/>
    <filament id="1" used_g="2.00"/><filament id="2" used_g="1.62"/></plate>
    <plate><metadata key="index" value="3"/><metadata key="prediction" value="0"/><metadata key="weight" value="0"/></plate></config>`;
  const plates = P.parseSliceInfo(xml);
  assert.equal(plates.length, 2, 'placa vazia é ignorada');
  assert.equal(plates[0].grams, 36.71);
  near(plates[0].minutes, 6730 / 60);
  near(plates[1].grams, 3.62, 0.001); // soma dos filamentos quando weight = 0
});

test('texto de OCR: PT-BR, 1 filamento', () => {
  const text = `Filamento Modelo Total
1 PLA Basic 12.34 m 36.71 g 12.34 m 36.71 g
Total 12.34 m 36.71 g 12.34 m 36.71 g
Tempos de troca de filamento: 0
Custo: 3,67
Estimativa
Tempo de preparação 5m42s
Tempo de impressão do modelo 1h46m
Tempo total: 1h52m`;
  const r = P.parseSlicerSummary(text);
  assert.equal(r.grams, 36.71);
  assert.equal(r.minutes, 112);
});

test('texto de OCR: inglês, 2 filamentos, pega a coluna Total', () => {
  const text = `Filament Model Total
1 PLA 8.10 m 24.15 g 9.02 m 26.90 g
2 PLA 3.05 m 9.10 g 4.40 m 13.12 g
Total 11.15 m 33.25 g 13.42 m 40.02 g
Filament change times: 12
Cost: 4.00
Estimation
Prepare time 6m10s
Model printing time 3h05m
Total time: 3h11m`;
  const r = P.parseSlicerSummary(text);
  assert.equal(r.grams, 40.02);
  assert.equal(r.minutes, 191);
});

test('texto de OCR: menos de 1 hora e erros típicos do OCR', () => {
  const r = P.parseSlicerSummary(`Total 1,20 m 3,62 9\nCusto: 0,36\nTempo total: 45m26s`);
  near(r.grams, 3.62);
  near(r.minutes, 45 + 26 / 60);
  // gramas inteiras
  assert.equal(P.extractGrams('Total 1234 m 49 g'), 49);
  // custo do fatiador não pode virar gramatura
  assert.equal(P.extractGrams('Total 12.34 m\nCusto: 99.99 g'), null);
  // tempo sem rótulo legível: fica com o maior
  assert.equal(P.extractTime('Tmpo d prep 5m42s\nTmp ttal 1h52m\nmodelo 1h46m'), 112);
  // metros não podem virar minutos
  assert.equal(P.extractTime('Total 12.34 m 36.71 g'), null);
});

test('resumo de 2 placas: metros em cima, gramas embaixo (texto real do OCR)', () => {
  const table = (total, meters = '780m') => `Filamento Modelo Suporte Corado Torre Total
2 421m 007m 011m 007m 446m
12759 0.20g 0.35g 0.22g 13529
m4 29Tm 000m 039m 004m 334m
8.83g 0.00g 1.17g 0,11g 10,12¢g
Total 712m 007m 050m 011m ${meters}
21589 0.20g 1.52g 0.34g ${total}
Custo total: 0,38
Estimativa de tempo
Placa 1 31m59s
Placa 2 31m57s
Total Thém`;
  for (const t of ['2363¢g', '2363g', '23639', '23,63g', '23.63 g', '23,639', '23.63 9']) assert.equal(P.extractGrams(table(t)), 23.63, t);
  // metros ilegíveis: confere pela soma das outras colunas
  assert.equal(P.extractGrams(table('2363g', '7B0m')), 23.63);
  // total ilegível ou que não combina com os metros: não chuta outro valor da tabela
  for (const t of ['263g', 'Z3b3g']) assert.equal(P.extractGrams(table(t)), null, t);
  near(P.extractTime(table('2363g')), 63 + 56 / 60); // "Total" ilegível: soma das placas
  assert.equal(P.extractTime('Placa 1 31m59s\nPlaca 2 31m57s\nTotal 1h4m'), 64);
  assert.equal(P.extractTime('Placa 1 31m59s\nPlaca 2 3?m57s\nTotal 1h4m'), 64);
  assert.equal(P.extractTime('Placa 1 31m59s\nPlaca 2 3?m57s\nTotal Thém'), null);
});

test('cartão do MakerWorld (texto real do OCR)', () => {
  const text = `0.2mm camada, 2 paredes, 15% de preenchimento
(4 SynGates
    p-  P1S,H2S,H2D,H2D Pro, A2L,P1P,P25.X1
Carbon X2D,H2C,X1E,A1,X1,A1 mini, H3C,P3C
|   + 495 ® 195
[H 1Placa     ® 3.5h 49g     & 0.4mm                   .
Placas de impressao (1)                                  Detalhes
Avaliacoes (8)                         LA 2 8 & JN`;
  const r = P.parseSlicerSummary(text);
  assert.equal(r.grams, 49);
  assert.equal(r.minutes, 210);
  // em inglês, com espaço e vírgula
  const en = P.parseSlicerSummary('1 Plate  ⏱ 12,4 h  ⚖ 132 g  0.4mm\nPLA | 120 g  PETG | 12 g');
  assert.equal(en.grams, 132);
  near(en.minutes, 744);
});

test('nome de impressora não vira tempo (H2D != 2 dias)', () => {
  assert.equal(P.extractTime('P1S,H2S,H2D,H2D Pro,A2L,X2D,H3C'), null);
  assert.equal(P.extractTime('H2D 1Placa 35h 49g'), 2100);
});

test('ícone lido como letra antes do valor (U7h, U132g, U12.4nh)', () => {
  assert.equal(P.extractTime('U1Placa U7h Ugg Uo0.4mm'), 420);
  near(P.extractTime('U1Placa U12.4nh U132g U 0.4mm'), 744);
  assert.equal(P.extractGrams('U1Placa U12.4nh U132g U 0.4mm\nPLA|120g PETG|12g'), 132);
  near(P.extractTime('U2Placas Uo08h U9g'), 48); // "0.8 h" lido como "08h"
});

test('suggestTimeFix: tempo 10x maior que o normal para o peso', () => {
  assert.equal(P.suggestTimeFix(49, 35 * 60), 210);   // 35 h para 49 g -> 3,5 h
  assert.equal(P.suggestTimeFix(9, 8 * 60), 48);      // 8 h para 9 g -> 0,8 h
  assert.equal(P.suggestTimeFix(49, 3.5 * 60), null); // normal
  assert.equal(P.suggestTimeFix(5, 120), null);       // peça pequena e curta: não mexe
  assert.equal(P.suggestTimeFix(400, 30 * 60), null); // impressão longa de verdade
});

test('findDecimalPoint acha o ponto de "3.5h" nos pixels', () => {
  // pixels reais do print do MakerWorld (linhas 284 a 293, colunas 128 a 153)
  const rows = [
    '36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36',
    '86 203 214 214 214 134 36 36 36 36 113 209 214 214 203 86 36 36 36 113 203 113 36 36 36 36',
    '36 134 36 36 160 192 66 36 36 36 113 198 86 36 36 36 36 36 36 113 203 113 36 36 36 36',
    '36 36 36 36 181 181 36 36 36 36 134 203 86 36 36 36 36 36 36 113 203 186 214 214 160 36',
    '36 86 203 214 160 36 36 36 36 36 134 214 214 214 181 36 36 36 36 113 209 160 36 134 203 86',
    '36 36 36 36 160 192 66 36 36 36 36 36 36 86 203 160 36 36 36 113 203 113 36 113 203 113',
    '36 36 36 36 134 203 86 36 36 36 36 36 36 36 181 160 36 36 36 113 203 113 36 113 203 113',
    '36 36 36 36 181 192 66 113 186 66 101 36 36 113 209 134 36 36 36 113 203 113 36 113 203 113',
    '113 209 214 214 203 86 36 134 209 113 160 214 214 214 160 36 36 36 36 113 203 113 36 113 203 113',
    '36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36 36',
  ].map(r => r.split(' ').map(Number));
  const width = rows[0].length;
  const gray = rows.flat();
  const dot = P.findDecimalPoint(gray, width, rows.length, { x0: 0, y0: 0, x1: width - 1, y1: rows.length - 1 });
  assert.equal(dot.count, 1);
  assert.equal(dot.x, 7.5); // entre o "3" (colunas 0-6) e o "5" (colunas 10+)
  // sem o ponto: apaga os pixels dele
  const noDot = rows.map(r => r.slice());
  noDot[7][7] = noDot[7][8] = noDot[8][7] = noDot[8][8] = noDot[8][9] = 36;
  assert.equal(P.findDecimalPoint(noDot.flat(), width, rows.length, { x0: 0, y0: 0, x1: width - 1, y1: rows.length - 1 }), null);
});

test('findDecimalPoint não inventa ponto em "86 g" pequeno (o 8 se parte em pedaços)', () => {
  // etiqueta "PLA | 86 g" de 7 px de altura, fundo cinza 90
  const rows = [
    '90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90',
    '90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90',
    '90 91 173 226 220 150 90 90 110 199 232 215 90 90 90 90 90 90 90 90 90 90 90 90',
    '90 130 235 124 155 234 101 93 217 193 101 108 90 90 90 90 90 90 90 90 90 90 90 90',
    '90 113 230 150 175 215 95 135 235 116 90 90 90 90 90 90 93 183 228 201 234 170 90 90',
    '90 93 186 235 235 152 90 157 235 199 229 193 95 90 90 90 150 235 128 125 235 170 90 90',
    '90 158 228 106 135 235 121 153 235 126 137 235 140 90 90 90 178 228 90 90 232 170 90 90',
    '90 163 226 106 135 235 126 117 235 131 133 235 128 90 90 90 161 235 121 130 235 170 90 90',
    '90 98 187 228 222 164 90 90 154 222 224 163 90 90 90 90 100 196 229 191 234 162 90 90',
    '90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 93 146 235 124 90 90',
    '90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 112 226 232 212 145 90 90 90',
    '90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90',
    '90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90 90',
  ].map(r => r.split(' ').map(Number));
  const width = rows[0].length;
  assert.equal(P.findDecimalPoint(rows.flat(), width, rows.length, { x0: 1, y0: 1, x1: width - 2, y1: rows.length - 2 }), null);
});

test('calcQuote mantém a fórmula original com os padrões', () => {
  // 36,71 g · 1h52m · R$100/kg · R$0,95/kWh · 100 W · 500%
  const q = P.calcQuote({ grams: 36.71, minutes: 112, filamentPrice: 100, kwhPrice: 0.95, watts: 100, marginPct: 500 });
  near(q.material, 3.671, 0.0001);
  near(q.energy, 0.1 * (112 / 60) * 0.95, 0.0001);
  near(q.price, (q.material + q.energy) * 6, 0.0001);
  near(q.price, 23.09, 0.005); // mesmo valor que a versão antiga mostrava
});

test('calcQuote com custos opcionais e quantidade', () => {
  const q = P.calcQuote({
    grams: 100, minutes: 120, filamentPrice: 100, kwhPrice: 1, watts: 100,
    machinePerHour: 1, failurePct: 10, extras: 5, marginPct: 100, quantity: 4,
  });
  // peso e tempo são de 1 peça: 4 peças = 400 g e 8 h; extras (por pedido) não multiplicam
  near(q.grams, 400); near(q.minutes, 480); near(q.gramsUnit, 100);
  near(q.material, 40); near(q.energy, 0.8); near(q.machine, 8);
  near(q.failure, 4.88); near(q.cost, 58.68); near(q.price, 117.36); near(q.unitPrice, 29.34);
});

test('calcQuote: aumentar a quantidade recalcula tudo, exceto extras por pedido', () => {
  const base = { grams: 50, minutes: 90, filamentPrice: 100, kwhPrice: 1, watts: 100, machinePerHour: 2, failurePct: 10, extras: 6, marginPct: 100 };
  const one = P.calcQuote({ ...base, quantity: 1 });
  const three = P.calcQuote({ ...base, quantity: 3 });
  near(three.material, one.material * 3); near(three.energy, one.energy * 3); near(three.machine, one.machine * 3);
  near(three.failure, one.failure * 3); near(three.extras, one.extras);
  near(three.grams, 150); near(three.minutes, 270);
  near(three.total, three.unitPrice * 3);
  assert.ok(three.total > one.total * 2);
});

test('calcQuote: total em centavos e desconto do Pix', () => {
  const q = P.calcQuote({ grams: 49, minutes: 210, filamentPrice: 100, kwhPrice: 0.95, watts: 100, marginPct: 500, pixPct: 5 });
  assert.equal(q.total, 31.4);       // mesmo valor da tela
  assert.equal(q.pixTotal, 29.83);   // 31,40 - 5%
  assert.equal(q.pixSavings, 1.57);
  // várias peças: total = preço por peça arredondado × quantidade (sem centavo perdido)
  const many = P.calcQuote({ grams: 10, minutes: 60, filamentPrice: 100, kwhPrice: 1, watts: 100, marginPct: 233, quantity: 3, pixPct: 5 });
  assert.equal(many.total, Math.round(many.unitPrice * 3 * 100) / 100);
  // sem desconto
  assert.equal(P.calcQuote({ grams: 49, minutes: 210, filamentPrice: 100, kwhPrice: 0.95, watts: 100, marginPct: 500 }).pixTotal, 31.4);
});

test('calcQuote ignora valores negativos ou vazios', () => {
  const q = P.calcQuote({ grams: -5, minutes: NaN, filamentPrice: 100, kwhPrice: 1, watts: 100, marginPct: 100 });
  assert.equal(q.price, 0);
});
