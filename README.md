# Orça3D · Calculadora de Custos 3D

Calcula o preço de venda de uma impressão 3D a partir do resumo do fatiador.
Tudo roda no navegador: nenhum arquivo é enviado para servidor nenhum.
O site registra só o nome das ações (ex.: PDF gerado), sem valores nem nomes. Veja `privacidade.html`.

Site: **https://orca3d-ten.vercel.app** (Vercel, publica sozinho a cada envio para o GitHub).

## Instalar no celular (vira app na tela inicial)

- **iPhone:** abra o site no Safari, toque em **Compartilhar** (no iOS 26 fica dentro do botão ⋯),
  depois **Adicionar à Tela de Início** e **Adicionar**. O próprio site mostra esse passo a passo no botão
  **Instalar app**. Se o link foi aberto dentro do Instagram ou WhatsApp, abra no Safari primeiro.
- **Android:** toque em **Instalar app** (o Chrome mostra a instalação) ou no menu ⋮ > **Instalar app**.
- Instalado, abre em tela cheia, sem a barra do navegador, e funciona **sem internet** (a leitura de print
  precisa de internet só na primeira vez, para baixar o leitor).
- No celular, depois de gerar o orçamento, o botão **Enviar PDF** abre o menu de compartilhar
  (WhatsApp, e-mail, Arquivos). **Colar print copiado** lê a imagem que você copiou.

## Como usar

1. Clique duas vezes em **`iniciar-calculadora.bat`**. O navegador abre sozinho em `http://localhost:4173/`.
2. Envie os dados da impressão de um destes jeitos:
   - **Print do perfil de impressão no MakerWorld** (o cartão com "1 Placa · 3.5 h · 49 g"):
     tire o print com `Win + Shift + S` e cole com `Ctrl + V`.
   - **Print do resumo do fatiador** (Bambu Studio / Orca): arraste, clique para escolher ou cole.
     Funciona melhor com o quadro de resumo recortado.
   - O leitor de imagem às vezes "perde" o ponto decimal de números pequenos ("3.5 h" vira "35h").
     A calculadora confere os pixels entre os dígitos para recuperar o ponto e, se o tempo ainda
     parecer incompatível com o peso, avisa e oferece a correção com um clique.
   - **Arquivo fatiado**: `.gcode` (Bambu Studio, Orca, PrusaSlicer, Cura, Simplify3D) ou `.gcode.3mf`
     (Bambu Studio / Orca). É o jeito mais preciso. Se o 3MF tiver várias placas, dá para escolher uma ou somar todas.
   - **Digitando**: peso em gramas e tempo (`2h 35m`, `45m`, `1:30` ou só `2` para 2 horas).
3. Ajuste seus custos. Eles ficam salvos no navegador.
4. Clique em **Emitir orçamento em PDF**, preencha o nome do cliente e a descrição da peça e clique em
   **Gerar PDF**. O arquivo (`Orcamento-0001-Nome-do-Cliente.pdf`) vai para a pasta de Downloads.
   - O PDF é para o cliente: mostra preço, quantidade, validade e o **valor no Pix com 5% de desconto**
     (percentual editável na janela). Custos internos e lucro **não** aparecem.
   - **Foto do produto** (opcional): na janela do orçamento, cole com `Ctrl + V`, arraste ou escolha a imagem.
     Ela sai no PDF ao lado dos totais e não é enviada para servidor nenhum.
   - A numeração é sequencial e fica salva no navegador, assim como o nome do seu negócio e o contato.
5. Ou clique em **Copiar orçamento** para levar o detalhamento completo (com custos) para onde quiser.

## Como o preço é calculado

```
filamento  = gramas ÷ 1000 × preço do kg
energia    = watts ÷ 1000 × horas × tarifa do kWh
desgaste   = horas × R$/h da máquina                (opcional)
produção   = filamento + energia + desgaste
falhas     = produção × % de reserva                (opcional)
custo total = produção + falhas + extras por pedido (opcional)
preço      = custo total + margem de lucro (% sobre o custo total)
por peça   = preço ÷ quantidade de peças (arredondado em centavos)
peso e tempo informados são de UMA peça: o cálculo usa peso × quantidade e tempo × quantidade
(filamento, energia, desgaste e falhas crescem com a quantidade; "Extras por pedido" ficam fixos)
total      = preço por peça × quantidade
no Pix     = total − 5% (desconto configurável)
```

Padrões: filamento R$ 100/kg, energia R$ 0,95/kWh (EDP-ES), impressora 100 W (Bambu Lab A1) e margem de 500%.

## Estrutura

| Arquivo | O que faz |
|---|---|
| `index.html` | Página |
| `css/styles.css` | Visual |
| `js/parsers.js` | Funções puras: números, tempos, G-code, 3MF, texto do print e cálculo |
| `js/files.js` | Abre `.gcode` e `.gcode.3mf` (ZIP) no navegador |
| `js/ocr.js` | Lê o print com Tesseract.js (baixado só na primeira imagem) |
| `js/pdf.js` | Monta o PDF do orçamento para o cliente |
| `js/vendor/jspdf.umd.min.js` | Biblioteca jsPDF 2.5.2 (MIT), local para funcionar sem internet |
| `js/app.js` | Interface: campos, cálculo ao vivo, custos salvos, copiar, emitir PDF |
| `js/pwa.js` | App instalável: botão e passo a passo de instalação (iPhone/Android) |
| `sw.js` | Service worker: deixa o app abrir sem internet (aumente `VERSION` ao mudar arquivos) |
| `manifest.webmanifest`, `icons/` | Nome, cores e ícones do app (`python scripts/make-icons.py` recria os ícones) |
| `serve.ps1` / `iniciar-calculadora.bat` | Servidor local do Windows, sem instalar nada |
| `tests/` | Testes e arquivos de exemplo |

## Testes

```bash
node --test tests/parsers.test.js     # funções de leitura e cálculo
python tests/make-fixtures.py         # recria os prints e arquivos de exemplo
# teste no navegador (precisa do playwright-core e do servidor rodando):
PLAYWRIGHT_CORE=/caminho/para/playwright-core node tests/e2e.cjs http://localhost:4173/
PLAYWRIGHT_CORE=/caminho/para/playwright-core node tests/pwa.cjs http://localhost:4173/            # app no celular
PLAYWRIGHT_CORE=/caminho/para/playwright-core node tests/shoot-devices.cjs http://localhost:4173/ saida/  # fotos por aparelho
```

## Limitações

- A leitura de print precisa de internet na primeira vez (baixa o Tesseract.js). Arquivos `.gcode`/`.3mf` funcionam offline.
- `.bgcode` (G-code binário da Prusa) não é suportado: exporte em `.gcode` comum.
- No Cura o G-code só traz metros de filamento; o peso é estimado para PLA 1,75 mm.
