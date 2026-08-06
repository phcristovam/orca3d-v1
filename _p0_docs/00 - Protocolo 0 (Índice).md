---
tags: [protocolo-0, layer-studio, ecommerce, moc]
criado: 2026-06-10
status: ativo
---

# 🧭 Protocolo 0 — Layer Studio E-commerce

> **Documentação fundacional do projeto de e-commerce próprio da Layer Studio.**
> Loja online 100% proprietária para venda de produtos personalizados de impressão 3D.

---

## 📌 O que é o Protocolo 0?

O Protocolo 0 é o ponto de partida do projeto: toda decisão de estrutura, design, segurança e dados nasce aqui. Antes de escrever qualquer linha de código, este protocolo define **o quê**, **por quê** e **como**.

---

## 🗂️ Páginas da Documentação

### Fundamentos
- [[01 - Visão Geral do Projeto]] — missão, objetivos, público-alvo
- [[02 - Escopo e Requisitos]] — funcionalidades, MVP, o que fica de fora
- [[13 - Registro de Decisões (ADR)]] — decisões fechadas e abertas, com justificativa

### Técnica
- [[03 - Arquitetura e Stack Tecnológica]] — stack, estrutura do sistema, integrações
- [[04 - Modelagem de Dados]] — entidades, banco de dados, relacionamentos

### Produto
- [[05 - Design System e Identidade Visual]] — minimalismo, glassmorphism, tokens, componentes, a11y
- [[06 - Catálogo e Produtos]] — estrutura do catálogo, produção sob demanda D+3

### Operação
- [[07 - Pagamentos e Checkout]] — gateways, fluxo de compra, frete, antifraude
- [[08 - Segurança]] — autenticação, proteção, boas práticas (OWASP 2025)
- [[09 - Dados e LGPD]] — privacidade, conformidade legal, políticas
- [[12 - Fiscal, Operações e Pós-venda]] — NF-e, produção, expedição, SAC, trocas

### Execução
- [[10 - Infraestrutura e Deploy]] — hospedagem, CI/CD, ambientes
- [[11 - Roadmap e Fases]] — cronograma, fases de entrega, próximos passos

---

## 🎯 Princípios do Projeto

1. **Simples** — sem excesso de features; cada elemento tem propósito
2. **Prático** — fácil de manter, fácil de operar no dia a dia
3. **Robusto** — seguro, escalável e confiável desde o início
4. **Bonito** — minimalismo com glassmorphism; o produto é o protagonista

---

*Última atualização: 2026-06-10 — fundação técnica e de infra fechada (ADRs 001–006 + 009: MEI, NF-e SEFAZ, Abacate Pay, Registro.br, Medusa.js 2.x, e-commerce padrão D+3, hospedagem Railway). Página 05 (Design System) expandida para sistema implementável. Pendente: ADR-007 (identidade visual) e ADR-008 (cartão no MVP).*
