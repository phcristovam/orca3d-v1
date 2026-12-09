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
  // ponto decimal perdido
  assert.equal(P.extractGrams('Total 1234 m 3671 g'), 36.71);
  // custo do fatiador não pode virar gramatura
  assert.equal(P.extractGrams('Total 12.34 m\nCusto: 99.99 g'), null);
  // tempo sem rótulo legível: fica com o maior
  assert.equal(P.extractTime('Tmpo d prep 5m42s\nTmp ttal 1h52m\nmodelo 1h46m'), 112);
  // metros não podem virar minutos
  assert.equal(P.extractTime('Total 12.34 m 36.71 g'), null);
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
  near(q.material, 10); near(q.energy, 0.2); near(q.machine, 2);
  near(q.failure, 1.22); near(q.cost, 18.42); near(q.price, 36.84); near(q.unitPrice, 9.21);
});

test('calcQuote ignora valores negativos ou vazios', () => {
  const q = P.calcQuote({ grams: -5, minutes: NaN, filamentPrice: 100, kwhPrice: 1, watts: 100, marginPct: 100 });
  assert.equal(q.price, 0);
});
