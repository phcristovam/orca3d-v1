# Graph Report - C:\Users\phenr\Documents\Claude\Protocolo 0\_p0_docs  (2026-07-11)

## Corpus Check
- Corpus is ~11,197 words - fits in a single context window. You may not need a graph.

## Summary
- 108 nodes · 161 edges · 13 communities (10 shown, 3 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 17 edges (avg confidence: 0.84)
- Token cost: 113,064 input · 0 output

## Community Hubs (Navigation)
- Segurança, LGPD & Roadmap
- Backend & Arquitetura (Medusa)
- Pagamentos & Frete
- Infraestrutura & Deploy
- Operações & Produção
- Catálogo & Produtos
- Visão & Escopo do Projeto
- Design System & Estilo Visual
- Fiscal (NF-e, MEI, Bling)
- Modelagem de Dados (Pedidos)
- Fora do Escopo (v2/v3)
- Tipografia
- Atendimento ao Cliente (SAC)

## God Nodes (most connected - your core abstractions)
1. `Protocolo 0 — E-commerce Layer Studio` - 14 edges
2. `LGPD (Lei 13.709/2018)` - 11 edges
3. `OWASP Top 10:2025` - 10 edges
4. `Nota Fiscal (NF-e)` - 10 edges
5. `Medusa.js 2.x (backend e-commerce)` - 9 edges
6. `Pedido (orders)` - 9 edges
7. `Railway (hospedagem tudo-em-um)` - 9 edges
8. `Escopo do MVP (v1.0)` - 8 edges
9. `Arquitetura (Monolito Modular)` - 8 edges
10. `Glassmorphism` - 8 edges

## Surprising Connections (you probably didn't know these)
- `Sob medida via WhatsApp (fora do site)` --semantically_similar_to--> `Fora do Escopo do MVP (v2/v3)`  [INFERRED] [semantically similar]
  06 - Catálogo e Produtos.md → 02 - Escopo e Requisitos.md
- `Auditoria e Monitoramento (logs, Sentry)` --semantically_similar_to--> `Máquina de Estados do Pedido`  [INFERRED] [semantically similar]
  08 - Segurança.md → 04 - Modelagem de Dados.md
- `Plano de Resposta a Incidente (Res. CD/ANPD 15/2024)` --semantically_similar_to--> `Auditoria e Monitoramento (logs, Sentry)`  [INFERRED] [semantically similar]
  09 - Dados e LGPD.md → 08 - Segurança.md
- `SuperFrete (frete no lançamento)` --conceptually_related_to--> `Envio`  [INFERRED]
  07 - Pagamentos e Checkout.md → 04 - Modelagem de Dados.md
- `ADR-006 — E-commerce padrão, produção D+3` --rationale_for--> `Catálogo (vitrine única, sem categorias)`  [EXTRACTED]
  13 - Registro de Decisões (ADR).md → 06 - Catálogo e Produtos.md

## Hyperedges (group relationships)
- **Stack e infraestrutura implantada no Railway** — 03_arquitetura_e_stack_tecnologica_medusa_js, 03_arquitetura_e_stack_tecnologica_next_js, 03_arquitetura_e_stack_tecnologica_postgresql, 03_arquitetura_e_stack_tecnologica_redis, 10_infraestrutura_e_deploy_railway [EXTRACTED 1.00]
- **Fluxo de comunicação de prazo total (produção D+3 + frete)** — 06_catalogo_e_produtos_producao_sob_demanda_d3, 07_pagamentos_e_checkout_comunicacao_prazo, 07_pagamentos_e_checkout_superfrete, 07_pagamentos_e_checkout_checkout [EXTRACTED 0.95]
- **Ciclo de vida e fulfillment do pedido** — 04_modelagem_de_dados_pedido, 04_modelagem_de_dados_pagamento, 04_modelagem_de_dados_nota_fiscal, 04_modelagem_de_dados_envio, 04_modelagem_de_dados_maquina_estados_pedido [EXTRACTED 0.95]

## Communities (13 total, 3 thin omitted)

### Community 0 - "Segurança, LGPD & Roadmap"
Cohesion: 0.10
Nodes (22): Requisitos Não-Funcionais (LCP<2s, uptime, WCAG AA), shadcn/ui, Componentes do Design System (shadcn/ui), ProductCard (fundo sólido, não glass — performance), Estornos e Cancelamentos, Webhooks e Confirmação (idempotente, assinatura), Headers e Transporte (HTTPS/HSTS/CSP), OWASP Top 10:2025 (+14 more)

### Community 1 - "Backend & Arquitetura (Medusa)"
Cohesion: 0.21
Nodes (13): Arquitetura (Monolito Modular), Autenticação Medusa (clientes + admin), Medusa.js 2.x (backend e-commerce), Medusa JS SDK (Store API client), Next.js Storefront (React 19), PostgreSQL, Redis (cache/eventos/workflows), Resend (e-mail transacional) (+5 more)

### Community 2 - "Pagamentos & Frete"
Cohesion: 0.22
Nodes (13): Pagamento (payments), Abacate Pay (gateway Pix), Antifraude e Chargeback (Pix sem chargeback), Boleto (descartado do MVP), Cartão de crédito (evolução pós-lançamento), Fluxo de Checkout (mínima fricção, guest), Melhor Envio (frete — evolução futura), Camada PaymentProvider abstrata (+5 more)

### Community 3 - "Infraestrutura & Deploy"
Cohesion: 0.20
Nodes (10): Cloudflare R2 (armazenamento S3-compatível), Ambientes (Produção/Staging/Local), Backups (diário, restore mensal), CI/CD (GitHub Actions + Railway), Cloudflare (DNS + WAF/CDN + R2), Domínio e DNS (Registro.br + Cloudflare), Monitoramento (Uptime, Sentry, Lighthouse), Railway (hospedagem tudo-em-um) (+2 more)

### Community 4 - "Operações & Produção"
Cohesion: 0.22
Nodes (9): Regras de Negócio Principais, Máquina de Estados do Pedido, Produção sob demanda D+3, Comunicação de Prazo (produção + despacho), Auditoria e Monitoramento (logs, Sentry), Plano de Resposta a Incidente (Res. CD/ANPD 15/2024), Embalagem e Expedição, Fila de Produção (capacidade de impressão) (+1 more)

### Community 5 - "Catálogo & Produtos"
Cohesion: 0.28
Nodes (9): Categoria, Produto (products), VarianteProduto (product_variants), Anatomia de um Produto, Busca por texto (nome + palavras-chave), Catálogo (vitrine única, sem categorias), Padrão de Fotografia (até 10 fotos, WebP/AVIF), Precificação manual (+1 more)

### Community 6 - "Visão & Escopo do Projeto"
Cohesion: 0.39
Nodes (8): Princípios do Projeto (Simples, Prático, Robusto, Bonito), Protocolo 0 — E-commerce Layer Studio, Layer Studio, Loja Proprietária (sem marketplace), Missão do Projeto (simples, prático, robusto), Público-Alvo, Escopo do MVP (v1.0), Fase 0 — Fundação

### Community 7 - "Design System & Estilo Visual"
Cohesion: 0.29
Nodes (8): Tailwind CSS, Cor accent provisória #7C6FFF, Acessibilidade (WCAG 2.1 AA), Glassmorphism, Minimalismo, next-themes (alternância dark/light), Tokens de Cor (semânticos, dark/light), ADR-007 — Cor accent da marca (aberta)

### Community 8 - "Fiscal (NF-e, MEI, Bling)"
Cohesion: 0.43
Nodes (7): NotaFiscal (invoices — extensão custom), Bling (ERP — NF-e ilimitada), Certificado digital e-CNPJ A1, Nota Fiscal (NF-e), ADR-001 — Regime tributário MEI, ADR-002 — Emissor NF-e gratuito SEFAZ, MEI (regime tributário)

### Community 9 - "Modelagem de Dados (Pedidos)"
Cohesion: 0.40
Nodes (5): Cliente (customers), Endereço, Envio, Pedido (orders), Valores monetários em centavos (inteiros)

## Knowledge Gaps
- **31 isolated node(s):** `Público-Alvo`, `Loja Proprietária (sem marketplace)`, `Fora do Escopo do MVP (v2/v3)`, `PostgreSQL`, `Redis (cache/eventos/workflows)` (+26 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Protocolo 0 — E-commerce Layer Studio` connect `Visão & Escopo do Projeto` to `Segurança, LGPD & Roadmap`, `Backend & Arquitetura (Medusa)`, `Pagamentos & Frete`, `Infraestrutura & Deploy`, `Catálogo & Produtos`, `Design System & Estilo Visual`, `Fiscal (NF-e, MEI, Bling)`, `Modelagem de Dados (Pedidos)`?**
  _High betweenness centrality (0.307) - this node is a cross-community bridge._
- **Why does `Pedido (orders)` connect `Modelagem de Dados (Pedidos)` to `Backend & Arquitetura (Medusa)`, `Pagamentos & Frete`, `Operações & Produção`, `Catálogo & Produtos`, `Visão & Escopo do Projeto`, `Fiscal (NF-e, MEI, Bling)`?**
  _High betweenness centrality (0.156) - this node is a cross-community bridge._
- **Why does `LGPD (Lei 13.709/2018)` connect `Segurança, LGPD & Roadmap` to `Fiscal (NF-e, MEI, Bling)`, `Modelagem de Dados (Pedidos)`, `Operações & Produção`, `Visão & Escopo do Projeto`?**
  _High betweenness centrality (0.155) - this node is a cross-community bridge._
- **What connects `Público-Alvo`, `Loja Proprietária (sem marketplace)`, `Fora do Escopo do MVP (v2/v3)` to the rest of the system?**
  _36 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Segurança, LGPD & Roadmap` be split into smaller, more focused modules?**
  _Cohesion score 0.1038961038961039 - nodes in this community are weakly interconnected._