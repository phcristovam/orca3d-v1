---
tags: [protocolo-0, execucao, roadmap]
categoria: Execução
criado: 2026-06-10
---

# 11 — Roadmap e Fases

← [[00 - Protocolo 0 (Índice)]]

---

## 🗺️ Visão Geral das Fases

```
FASE 0          FASE 1           FASE 2          FASE 3         FASE 4
Fundação   ──►  Vitrine     ──►  Loja        ──► Lançamento ──► Evolução
(1-2 sem)       (2-3 sem)        (3-4 sem)       (1-2 sem)      (contínuo)
```

## 🧱 Fase 0 — Fundação (1–2 semanas)

- [ ] Validar este Protocolo 0 (revisar todas as páginas e fechar decisões pendentes)
- [x] ~~Decisões fechadas:~~ MEI (ADR-001), NF-e SEFAZ gratuito (ADR-002), Abacate Pay (ADR-003), Registro.br (ADR-004), **Medusa.js 2.x (ADR-005)**, e-commerce padrão D+3 (ADR-006)
- [ ] **Decisões restantes:** cor accent da marca (ADR-007), cartão no MVP (ADR-008)
- [ ] Registrar domínio (Registro.br) + Cloudflare + e-mail profissional
- [ ] Criar conta Abacate Pay + testar dev mode/webhooks
- [ ] Verificar credenciamento MEI p/ NF-e na SEFAZ do estado
- [ ] Setup Medusa 2.x local (backend + admin) + Postgres/Redis via Docker
- [ ] Setup storefront a partir do **Next.js Starter** do Medusa + tokens do design system
- [ ] Repositório + CI básico + Railway (staging)

## 🎨 Fase 1 — Vitrine (2–3 semanas)

> Storefront Next.js consumindo a Store API do Medusa (catálogo já vem do backend).

- [ ] Design system implementado (GlassCard, botões, tipografia, dark/light)
- [ ] Home com hero + categorias + destaques
- [ ] Catálogo com grid, filtros e busca (Store API do Medusa)
- [ ] Página de produto (galeria, variações, especificações, **badge de prazo D+3**)
- [ ] Cadastro inicial de produtos no admin Medusa (alguns reais p/ testar)
- [ ] Página institucional (Sobre, Contato) + canal WhatsApp p/ sob medida
- [ ] SEO básico: meta tags, sitemap, OG images
- 🎯 **Marco:** site no ar como vitrine navegável (sem checkout ainda)

## 🛒 Fase 2 — Loja Completa (3–4 semanas)

- [ ] Carrinho + checkout (guest e logado) — fluxos do Medusa
- [ ] **Provider de pagamento Abacate Pay** (Pix) + webhooks idempotentes
- [ ] (opcional) Mercado Pago p/ cartão, se decidido no ADR-008
- [ ] **Módulo de frete** (Melhor Envio/SuperFrete) — cotação em tempo real
- [ ] Fluxo de NF-e: admin exibe dados prontos p/ emitir no portal SEFAZ (manual)
- [ ] Conta do cliente: pedidos, status, endereços (Store API)
- [ ] Customizar status/labels de pedido no admin Medusa (produção D+3 → envio)
- [ ] E-mails transacionais PT-BR (confirmação, em produção, enviado, entregue)
- 🎯 **Marco:** primeira venda de teste real (homologação ponta a ponta)

## 🚀 Fase 3 — Lançamento (1–2 semanas)

- [ ] Checklist de segurança completo ([[08 - Segurança]])
- [ ] Documentos legais publicados ([[09 - Dados e LGPD]])
- [ ] Carga do catálogo real (fotos + descrições de todos os produtos)
- [ ] Testes: fluxo de compra completo em mobile e desktop, Lighthouse ≥ 90
- [ ] Backup + monitoramento + alertas ativos
- [ ] Soft launch (amigos/clientes existentes) → ajustes → **lançamento público**
- 🎯 **Marco:** loja oficialmente aberta 🎉

## 🌱 Fase 4 — Evolução Contínua

Backlog priorizado pós-lançamento:

| Item | Valor |
|------|-------|
| Configurador 3D no navegador (visualizar peça antes de comprar) | 🔥 Diferencial enorme |
| Avaliações de clientes com fotos | Prova social |
| Cupons e campanhas promocionais | Conversão |
| Recuperação de carrinho abandonado (e-mail) | Receita |
| Programa de fidelidade | Retenção |
| Blog/conteúdo sobre impressão 3D | SEO orgânico |

## ⚠️ Riscos e Mitigações

| Risco | Mitigação |
|-------|-----------|
| Escopo crescer sem controle | MVP fechado neste protocolo; tudo novo vai pra Fase 4 |
| Fotos de produto atrasarem o lançamento | Começar a fotografar já na Fase 0 |
| Integração de pagamento travar | Spike cedo (Fase 0) com conta sandbox |
| Pouco tráfego inicial | Soft launch com base existente + redes sociais da Layer |

## 🔗 Relacionado

- [[00 - Protocolo 0 (Índice)]]
- [[02 - Escopo e Requisitos]]
