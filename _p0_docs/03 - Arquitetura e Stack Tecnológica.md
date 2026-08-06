---
tags: [protocolo-0, tecnica, arquitetura]
categoria: Técnica
criado: 2026-06-10
---

# 03 — Arquitetura e Stack Tecnológica

← [[00 - Protocolo 0 (Índice)]]

---

## 🏗️ Filosofia da Arquitetura

> **Simples para começar, robusta para crescer.**

Monolito modular bem organizado em vez de microsserviços prematuros. Separação clara entre frontend, backend e dados, permitindo evolução sem reescrita.

## 🧱 Stack Decidida (ADR-005: Medusa.js)

> ✅ **Decisão fechada em [[13 - Registro de Decisões (ADR)]]:** backend **Medusa.js 2.x** + storefront **Next.js** customizado. O Medusa entrega catálogo, carrinho, checkout, pedidos, clientes, estoque e **painel admin prontos**; nós construímos a "cara" da loja (glassmorphism) e os módulos BR (Abacate Pay, frete).

### Backend — Medusa.js 2.x
| Camada | Tecnologia | Por quê |
|--------|-----------|---------|
| E-commerce engine | **Medusa.js 2.x** (Node/TS) | Carrinho, pedidos, estoque, admin prontos; open-source, modular |
| Banco | **PostgreSQL** | Requisito do Medusa; Railway ou Neon |
| Cache/eventos | **Redis** | Requisito do Medusa (workflows, eventos) |
| Pagamento | **Provider custom Abacate Pay** | Módulo de payment do Medusa (Pix) |
| Frete | **Módulo custom Melhor Envio/SuperFrete** | Cotação em tempo real |

### Storefront — Next.js (nosso design)
| Camada | Tecnologia | Por quê |
|--------|-----------|---------|
| Framework | **Next.js 16+ (React 19)** | Partir do **starter oficial do Medusa** (Next.js Starter Storefront) |
| Linguagem | **TypeScript** | Mesmo idioma do backend Medusa |
| Estilo | **Tailwind CSS** | Rápido para o design glassmorphism |
| Componentes | shadcn/ui (customizado) | Base acessível e minimalista |
| Dados | Medusa JS SDK (`@medusajs/js-sdk`) | Client oficial p/ Store API |

> 📌 **Next.js 16 (atual)**: Turbopack é o bundler padrão e o modelo de cache mudou — **Cache Components (`use cache`)**: cache sempre explícito, todo o resto é dinâmico por padrão. Ref: nextjs.org/blog/next-16

### Autenticação
- **Clientes:** módulo de auth nativo do Medusa (e-mail/senha na Store API)
- **Admin:** auth do painel Medusa + **2FA/proteções extras** (ver [[08 - Segurança]])
- ⚠️ Lucia foi descontinuado (03/2025) — irrelevante agora, o Medusa cobre auth

### Dados e Infra
| Camada | Tecnologia | Por quê |
|--------|-----------|---------|
| Hospedagem backend | **Railway** (Medusa + Postgres + Redis) | Medusa precisa de Node persistente; ~US$ 5–13/mês tudo junto |
| Hospedagem storefront | **Railway** (junto do backend) | Next.js; ADR-009 |
| Arquivos/imagens | S3-compatível (Cloudflare R2) | Barato, CDN integrada; Medusa tem módulo de file p/ S3 |
| E-mail transacional | Resend | Confirmações de pedido (módulo de notification) |

> 💰 **Custo total estimado do site no ar: ~US$ 10–15/mês** (ver ADR-005).

## 🗺️ Diagrama de Alto Nível

```
┌──────────────────────────────────────────────┐
│                  CLIENTE                     │
│        (navegador / mobile browser)          │
└──────────────────┬───────────────────────────┘
                   │ HTTPS
┌──────────────────▼───────────────────────────┐
│       STOREFRONT — Next.js (Railway)         │
│  Home · Catálogo · Produto · Carrinho        │
│  Checkout · Conta · (nosso glassmorphism)    │
└──────────────────┬───────────────────────────┘
                   │ Store API (Medusa JS SDK)
┌──────────────────▼───────────────────────────┐
│      BACKEND — Medusa.js 2.x (Railway)       │
│  Catálogo · Carrinho · Pedidos · Clientes    │
│  Estoque · Promoções · Admin Dashboard       │
│  + módulos custom: Abacate Pay · Frete BR    │
└───────┬──────────────┬──────────────┬────────┘
        │              │              │
┌───────▼─────┐ ┌──────▼──────┐ ┌─────▼──────────┐
│ PostgreSQL  │ │ Redis       │ │ Integrações    │
│ (Railway)   │ │ (eventos/   │ │ Abacate·Frete· │
│             │ │  workflows) │ │ R2·Resend      │
└─────────────┘ └─────────────┘ └────────────────┘
```

## 📁 Estrutura de Repositórios (proposta)

```
layer-studio/
├── backend/                  # projeto Medusa 2.x
│   ├── src/
│   │   ├── modules/          # módulos custom (abacatepay, frete-br)
│   │   ├── workflows/        # fluxos custom (se necessário)
│   │   ├── api/              # rotas custom
│   │   └── subscribers/      # eventos → e-mails, NF-e lembrete
│   └── medusa-config.ts
├── storefront/               # Next.js (a partir do starter Medusa)
│   ├── src/
│   │   ├── app/              # rotas (home, catálogo, produto, checkout)
│   │   ├── components/       # GlassCard, ProductCard, etc.
│   │   └── styles/           # tokens do design system
│   └── ...
└── docs/                     # espelho desta documentação
```

## 🔌 Integrações Externas

| Serviço | Função | Candidatos |
|---------|--------|------------|
| Pagamento | Pix, cartão, boleto | Mercado Pago, Stripe, Pagar.me, Asaas |
| Frete | Cálculo e etiquetas | Melhor Envio, SuperFrete, Correios API |
| E-mail | Transacional | Resend, SES |
| Analytics | Métricas de loja | Plausible / Umami (privacy-first) ou GA4 |

## 🔗 Relacionado

- [[04 - Modelagem de Dados]]
- [[10 - Infraestrutura e Deploy]]
