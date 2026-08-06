---
tags: [protocolo-0, decisoes, adr]
categoria: Fundamentos
criado: 2026-06-10
---

# 13 — Registro de Decisões (ADR)

← [[00 - Protocolo 0 (Índice)]]

> Cada decisão relevante do projeto fica registrada aqui com data, contexto e justificativa. Formato inspirado em Architecture Decision Records.

---

## ADR-001 — Regime tributário: MEI ✅ DECIDIDO

**Data:** 2026-06-10 · **Status:** Aceita

**Decisão:** Operar como **MEI** (já aberto, em nome do fundador).

**Consequências:**
- Limite de faturamento MEI (R$ 81 mil/ano) — monitorar; ao se aproximar, planejar migração para ME com contador
- Para emitir **NF-e de produto (modelo 55)** como MEI é preciso:
	1. **Credenciamento na SEFAZ estadual** (processo varia por estado)
	2. **Certificado digital e-CNPJ A1** (~R$ 200–250/ano)
	3. Desde 04/2023, usar **CRT 4 (MEI)** nas emissões
- Alternativa sem certificado: **NFA-e (Nota Fiscal Avulsa eletrônica)** direto no site da SEFAZ, em estados que oferecem — boa para baixo volume inicial
- ⚠️ **Declaração de conteúdo dos Correios NÃO substitui NF-e** para venda comercial: MEI vendendo produto é contribuinte de ICMS; uso indevido pode gerar sanção fiscal e **apreensão da mercadoria** em barreira estadual
- LGPD: MEI é "agente de pequeno porte" → prazo de comunicação de incidente em dobro (6 dias úteis, ver [[09 - Dados e LGPD]])

**Pendências:** credenciar na SEFAZ do estado, comprar certificado A1.

---

## ADR-002 — Emissor de NF-e: gratuito SEFAZ no lançamento, automatizar com volume ✅ DECIDIDO

**Data:** 2026-06-10 · **Status:** Aceita

**Decisão:** Começar com o **emissor gratuito da SEFAZ** (custo zero).

> ⚠️ **Limitação assumida:** o emissor gratuito é **manual** (não tem API) — cada nota é digitada no portal da SEFAZ (~3–5 min/pedido). Aceitável no volume inicial. O admin da loja deve exibir os dados do pedido prontos para copiar, minimizando o trabalho.

**Gatilho de migração:** quando a emissão manual consumir tempo demais (~1+ venda/dia consistente), migrar para **Bling (R$ 75/mês, NF-e ilimitada + estoque)** ou **Focus NFe (API, R$ 49,90/mês)** — aí sim emissão 100% automática no fluxo do pedido. A entidade `NotaFiscal` na modelagem ([[04 - Modelagem de Dados]]) já prevê isso.

**Pendências (Fase 0):** verificar na SEFAZ do estado: credenciamento MEI p/ NF-e, se há NFA-e disponível, e se exige certificado A1.

---

## ADR-003 — Gateway de pagamento: Abacate Pay (Pix) ✅ DECIDIDO

**Data:** 2026-06-10 · **Status:** Aceita

**Decisão:** **Abacate Pay** como gateway de Pix da loja.

**Justificativa:**
- **Pix: R$ 0,80 fixo/transação**, D+0, sem mensalidade — mais barato que Mercado Pago (0,99%) acima de R$ 81 de ticket
- Aceita MEI; SDKs open-source (Node/TS), webhooks, dev mode — fit perfeito com a stack
- DX excelente para integração no checkout próprio

**Riscos assumidos e mitigações:**
- **Cartão ainda não disponível** ("em breve") → MVP pode lançar **Pix-only** ou adicionar **Mercado Pago só para cartão** (decidir na Fase 0/1 conforme demanda de parcelamento). Camada **`PaymentProvider` abstrata** no código mantém a porta aberta sem reescrever o checkout
- Empresa jovem (2024), limites iniciais de volume → Pix é D+0 (sem saldo retido); fallback simples para MP se necessário
- Entrar na **lista de espera do cartão** do Abacate desde já

**Pendências (Fase 0):** criar conta, testar dev mode/webhooks, confirmar limites iniciais de volume.

---

## ADR-004 — Domínio: Registro.br direto ✅ DECIDIDO

**Data:** 2026-06-10 · **Status:** Aceita

**Contexto:** Usuário sugeriu GoDaddy. Pesquisa mostrou:
- Todo `.com.br` é registrado no **Registro.br/NIC.br** — a GoDaddy é só revendedora com margem
- **Registro.br direto: R$ 40/ano fixo** (registro e renovação, paga com Pix)
- GoDaddy: ~R$ 39,99 no 1º ano, mas **renovação ~R$ 79,99/ano** (o dobro)
- `.com` na GoDaddy tem a mesma pegadinha: ~R$ 12,99 no 1º ano → **~R$ 119,99/ano na renovação**

**Decisão:** registrar `layerstudio.com.br` **direto no Registro.br** (R$ 40/ano).

**Passo a passo (ordem importa!):**
1. Criar conta no Registro.br e registrar o domínio
2. Adicionar o site na **Cloudflare primeiro** (plano free)
3. Só então alterar os nameservers no Registro.br para os da Cloudflare — *o Registro.br valida se os nameservers já respondem pela zona antes de aceitar*
4. E-mail profissional (`contato@`, `privacidade@`) via Cloudflare Email Routing (grátis, redireciona) ou Zoho Mail

---

## ADR-005 — Backend: Medusa.js 2.x ✅ DECIDIDO

**Data:** 2026-06-10 · **Status:** Aceita

**Decisão:** **Medusa.js 2.x** como backend de e-commerce + **storefront Next.js customizado** (design glassmorphism nosso).

**Contexto decisivo — pivô do modelo de negócio:** a loja será um **e-commerce padrão**. Não haverá fluxo de orçamento/briefing nem fila de produção no sistema: **todos os produtos são feitos sob demanda com prazo fixo de produção de 3 dias úteis antes do envio** (comunicado com destaque na loja). Isso eliminou as duas customizações que pesavam contra o Medusa.

**O que o Medusa dá pronto:** catálogo + variações, carrinho, checkout, pedidos (máquina de estados), clientes, estoque, descontos/cupons e **painel admin completo** — semanas de desenvolvimento economizadas.

**Trabalho custom restante:**
1. Provider de pagamento **Abacate Pay** (módulo de payment do Medusa)
2. Módulo de frete **Melhor Envio/SuperFrete** (cotação em tempo real)
3. Storefront Next.js com nosso design system (partir do starter oficial do Medusa)
4. E-mails transacionais em PT-BR + comunicação do prazo D+3

**Infra (site no ar): ~US$ 10–15/mês**
- Backend Medusa + Postgres + Redis → **Railway** (~US$ 5–13)
- Storefront Next.js → **Railway** (junto do backend, ver ADR-009)
- Imagens → Cloudflare R2 · DNS/WAF → Cloudflare · E-mail → Resend (grátis)

**Hospedagem de banco:** Postgres no Railway (junto do backend) ou Neon. **Supabase descartado** (free tier pausa projeto inativo + ecossistema BaaS que não usaremos).

> 💚 **Licença / custo confirmado (fonte oficial medusajs.com/pricing):** o framework Medusa é **gratuito e open-source (MIT)** para self-host — uso comercial liberado, **sem taxa sobre faturamento (GMV 0,0%)**, sem licença especial, pedidos/produtos/canais **ilimitados**. Os planos pagos (US$ 29/99/299) são do **Medusa Cloud** (hospedagem gerenciada opcional) — não usaremos; nosso único custo é a infra no Railway.

**Risco aceito:** curva de aprendizado da arquitetura modular do Medusa 2.x — mitigado pelo modelo de negócio padrão (pouca customização) e docs/starter oficiais.

---

## ADR-006 — Modelo de negócio: e-commerce padrão, produção sob demanda D+3 ✅ DECIDIDO

**Data:** 2026-06-10 · **Status:** Aceita

**Decisão:** A loja opera como **e-commerce padrão** ("mantendo as raízes"):
- **Sem** formulário de briefing / fluxo de orçamento personalizado no MVP
- **Sem** fila de produção no sistema
- **Todos os produtos são produzidos sob demanda** com **prazo fixo de 3 dias úteis de fabricação/personalização antes do envio**
- O prazo D+3 é comunicado com destaque: página de produto, carrinho, checkout e e-mails (prazo total exibido = 3 dias úteis + frete)

**Consequências:**
- Catálogo de tipo único (sem distinção pronta-entrega vs personalizado)
- "Personalização" vira **variação de produto** (cor, material, tamanho, texto gravado via campo no produto)
- Briefing livre/orçamento sob medida fica como possível evolução futura (Fase 4), fora do sistema (WhatsApp/e-mail) se houver demanda
- Entidade `custom_quotes` sai da modelagem do MVP

---

## ADR-009 — Hospedagem: tudo no Railway ✅ DECIDIDO

**Data:** 2026-06-10 · **Status:** Aceita

**Decisão:** Hospedar **backend Medusa + storefront Next.js + PostgreSQL + Redis** no **Railway** (uma conta, uma fatura). **Cloudflare** na frente como DNS + WAF/CDN + R2 (imagens).

**Descartados:**
- **Vercel** — free tier (Hobby) é p/ uso não-comercial; loja exigiria Pro (US$ 20/mês). Manter o storefront no Railway evita a ambiguidade e centraliza a gestão
- **Cloudflare Pages** — alternativa grátis válida, mas optamos por concentrar tudo no Railway pela simplicidade (1 painel)
- **Replit** — é IDE/prototipagem, não plataforma de produção; caro e menos confiável para SLA de e-commerce

**Consequência:** custo ~US$ 10–15/mês, gestão unificada. Se um dia o tráfego justificar CDN dedicada para o front, Cloudflare Pages/Vercel ficam como evolução.

---

## ADR-010 — Catálogo enxuto: sem categorias/filtros, busca por texto, preço manual ✅ DECIDIDO

**Data:** 2026-07-11 · **Status:** Aceita

**Contexto:** Revisão da nota [[06 - Catálogo e Produtos]]. No lançamento haverá **poucos produtos**, então categorias e filtros elaborados deixariam a loja com aparência vazia e só agregariam trabalho de implementação sem benefício real.

**Decisão:**
- **Sem categorias** no MVP — vitrine única, todos os produtos numa listagem só
- **Sem filtros** (material, cor, preço, prazo) e sem ordenação avançada — apenas **um campo de busca por texto** (nome + palavras-chave)
- **Fotos:** até **10 espaços** por produto, **sem mínimo obrigatório** (sobe quantas tiver)
- **Cores:** campo **opcional** no cadastro do produto, preenchido **manualmente** por nós (quais cores aquele produto tem). Produto sem variação de cor fica em branco
- **Precificação manual:** o preço é digitado por nós ao criar o produto no admin — a plataforma não calcula preço automaticamente
- **Peças sob medida (briefing livre):** fora do site, atendimento e preço combinados via **WhatsApp**

**Consequências:**
- Menos trabalho de implementação no MVP (sem taxonomia nem UI de filtros)
- Categorias, filtros e ordenação ficam como **evolução futura**, reintroduzidos quando o catálogo crescer a ponto da vitrine única ficar difícil de navegar
- Adicionado campo **status** (rascunho/ativo/pausado) na anatomia do produto para controlar visibilidade na vitrine

---

## ADR-011 — Lançamento: Pix-only, sem boleto, frete SuperFrete, sem descontos, prazo produção+despacho ✅ DECIDIDO

**Data:** 2026-07-11 · **Status:** Aceita

**Contexto:** Revisão da nota [[07 - Pagamentos e Checkout]]. Alinhar os pagamentos, frete e comunicação de prazo ao momento real (MEI começando, foco em simplicidade e velocidade de lançamento).

**Decisão:**
- **Pagamento:** **Pix-only** no lançamento (Abacate Pay). **Boleto descartado** do MVP (conversão ruim, custo fixo, mais integração). Cartão fica como evolução pós-lançamento — ver ADR-008
- **Frete:** apenas **SuperFrete** no lançamento (grátis, simples, tem **Mini Envios** ideal para peças 3D leves). **Melhor Envio** como evolução futura
- **Descontos:** lançamento com **preço padrão, sem descontos** (nem desconto no Pix). Campanhas promocionais e frete grátis só **depois da loja pronta e no ar**
- **Prazo:** todo produto exibe **prazo total = produção (D+3 úteis) + despacho/frete** (cotado pelo SuperFrete), na página de produto, carrinho, checkout e e-mails

**Consequências:**
- Menos integrações no MVP (um gateway, um frete, sem antifraude complexo — Pix não tem chargeback)
- Camada `PaymentProvider` abstrata mantém a porta aberta para cartão sem reescrever o checkout
- Comunicação de prazo mais honesta (produção + entrega separados) reduz reclamação de atraso

---

## ADR-008 — Cartão no MVP: Pix-only no lançamento ✅ DECIDIDO

**Data:** 2026-07-11 · **Status:** Aceita (era pendência, agora resolvida)

**Decisão:** **Não incluir cartão no lançamento.** A loja abre **Pix-only** (Abacate Pay). O cartão entra como **primeira evolução pós-lançamento**:
- Preferência: cartão do **Abacate Pay** quando ele lançar (mantém um só gateway)
- Alternativa: **Mercado Pago (Bricks)** se a demanda por parcelamento aparecer antes disso

**Justificativa:** simplicidade e velocidade de lançamento; Pix cobre a maior parte da demanda no ticket R$50–300; Pix não tem chargeback (risco de fraude quase nulo no início). A camada `PaymentProvider` abstrata permite plugar cartão depois sem retrabalho.

---

## 📋 Decisões ainda abertas

| # | Decisão | Depende de |
|---|---------|-----------|
| ADR-007 | Cor accent da marca (`#7C6FFF`?) | Identidade visual real da Layer |

## 🔗 Relacionado

- [[07 - Pagamentos e Checkout]]
- [[12 - Fiscal, Operações e Pós-venda]]
- [[11 - Roadmap e Fases]]
