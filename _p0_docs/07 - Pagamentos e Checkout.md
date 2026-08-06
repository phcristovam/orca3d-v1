---
tags: [protocolo-0, operacao, pagamentos, checkout]
categoria: Operação
criado: 2026-06-10
atualizado: 2026-07-11
---

# 07 — Pagamentos e Checkout

← [[00 - Protocolo 0 (Índice)]]

---

## 💳 Método de Pagamento (MVP)

> ✅ **ADR-008 / ADR-011:** o lançamento é **Pix-only** (Abacate Pay). **Sem cartão e sem boleto** no MVP — simplicidade máxima pra lançar. Cartão entra como primeira evolução quando o Abacate Pay lançar o dele (ou via Mercado Pago, se a demanda por parcelamento justificar antes).

> 📊 **Contexto de mercado (2025/2026):** o Pix **ultrapassou o cartão** no e-commerce BR (~40%+ das transações, aceito em ~95% das lojas — pesquisa Gmattos). O boleto **despencou para ~2–5%** das transações e tem conversão ruim (~40–60% dos boletos emitidos não são pagos). Para nosso ticket (R$50–300), o **Pix sozinho já cobre a maior parte da demanda no lançamento**.

| Método | Status | Observações |
|--------|--------|-------------|
| **Pix** | ✅ MVP (único) | Confirmação instantânea, **R$ 0,80 fixo** (Abacate Pay), D+0, **sem chargeback** (só MED p/ fraude comprovada) |
| **Cartão de crédito** | 🔜 Evolução | Entra pós-lançamento: cartão do Abacate Pay quando lançar, ou Mercado Pago (Bricks) se a demanda por parcelamento justificar antes |
| **Boleto** | ❌ Descartado | Conversão ruim, custo fixo pesa no ticket baixo, mais uma integração. Reavaliar só se surgir demanda B2B/brindes corporativos |
| **Pix Automático** | 🔮 Futuro | Recorrência com autorização única — relevante só se criarmos clube/assinatura |

## 🏦 Gateway: Abacate Pay (Pix)

> ✅ **ADR-003:** Abacate Pay como gateway de Pix. **R$ 0,80 fixo/transação**, D+0, aceita MEI, SDKs open-source e webhooks — fit perfeito com a stack Medusa/Next.

**Referência de custo do Pix (nosso ticket):**

| Ticket | Abacate (R$0,80 fixo) | % efetivo |
|--------|----------------------|-----------|
| R$ 50 | R$ 0,80 | 1,6% |
| R$ 81 | R$ 0,80 | ~1,0% (break-even vs MP 0,99%) |
| R$ 150 | R$ 0,80 | 0,53% |
| R$ 300 | R$ 0,80 | 0,27% |

> 💡 Quanto maior o ticket, mais o Pix fixo do Abacate compensa. Código com camada **`PaymentProvider` abstrata** — permite adicionar cartão (Mercado Pago/Abacate) depois sem reescrever o checkout.

## 🛒 Fluxo de Checkout (mínima fricção)

```
Carrinho ──► Identificação (e-mail ou login)
                │
                ▼
        Endereço + cálculo de frete (SuperFrete)
                │
                ▼
        Pagamento (Pix — QR code + copia-e-cola)
                │
                ▼
        Confirmação + e-mail + página de status
```

**Decisões de UX:**
- Checkout como **guest permitido** (cadastro opcional pós-compra)
- Uma página com etapas em accordion (não múltiplas páginas)
- CEP busca endereço automaticamente (ViaCEP)
- Resumo do pedido sempre visível em card glass lateral
- Pix: QR code + copia-e-cola na própria tela, com polling de confirmação
- **Prazo exibido no checkout:** produção (D+3 úteis) **+** despacho/frete — cliente vê a estimativa total antes de pagar

## ⏱️ Comunicação de Prazo (produção + despacho)

> ✅ **ADR-011:** todo produto exibe o prazo em **duas partes somadas**, com transparência:
> **Prazo total estimado = prazo de produção (D+3 úteis) + prazo de despacho/frete (cotado pelo SuperFrete)**

- Exibido na **página de produto, carrinho, checkout e e-mails**
- Exemplo de texto: *"Produzido sob demanda em até 3 dias úteis + prazo de entrega dos Correios/transportadora"*
- Após o envio, o **código de rastreio** vai por e-mail automático

## 📦 Frete — SuperFrete

> ✅ **ADR-011:** frete via **SuperFrete** no lançamento. Deixa o **Melhor Envio** como evolução futura se precisarmos de mais transportadoras.

| Opção | Observação |
|-------|-----------|
| Correios **Mini Envios** (até 300g) | ⭐ Ideal para peças 3D leves, frequentes no catálogo — mais barato |
| Correios PAC / SEDEX | Peças maiores/pesadas |
| Retirada local | Configurável, custo zero |

- **Por que SuperFrete:** grátis (paga-se só a etiqueta, desconto até ~80%), mais simples de integrar, e tem **Mini Envios** — perfeito pro mix leve das peças 3D
- Cálculo em tempo real no carrinho e checkout (peso/dimensões cadastrados por produto)
- Frete grátis acima de valor configurável no admin (usar em campanhas futuras)
- Código de rastreio anexado ao pedido → e-mail automático ao cliente

## 🔄 Webhooks e Confirmação

1. Gateway envia webhook de pagamento → endpoint `/api/webhooks/payment`
2. **Validar assinatura do webhook** (nunca confiar no payload sem verificação)
3. Atualizar status do pedido de forma **idempotente** (webhook pode chegar duplicado)
4. Disparar e-mail de confirmação + notificação interna (admin)

## 🛡️ Antifraude e Chargeback

> ✅ Vantagem do Pix-only: **Pix não tem chargeback** (só MED para fraude comprovada). No lançamento, o risco de chargeback é praticamente nulo. Quando cartão entrar, aplicar as boas práticas abaixo.

**Boas práticas (para quando o cartão entrar):**
- Antifraude nativo do gateway é suficiente no nosso porte (Mercado Pago inclui na taxa)
- Ativar **3DS 2** quando disponível (liability shift)
- Descritor de fatura claro: `LAYERSTUDIO`
- **Rastreio com comprovante de entrega** — evidência contra chargeback de "não recebi"
- Guardar evidências: logs de IP, e-mails de confirmação, comunicação com o cliente

## 💰 Estornos e Cancelamentos

- Cancelamento **antes de entrar em produção**: estorno integral automático via API do Abacate Pay
- **Após produção iniciada:** política de não-estorno comunicada **antes** da compra (página de Termos) — como tudo é produzido sob demanda, não há pronta-entrega
- Direito de arrependimento (CDC 7 dias): produto sob encomenda tem particularidades — aviso prévio claro é obrigatório; políticas detalhadas em [[12 - Fiscal, Operações e Pós-venda]]

## 🏷️ Preços e Descontos

> ✅ **ADR-011:** lançamento com **preço padrão, sem descontos** (nem desconto no Pix). Campanhas promocionais e frete grátis promocional ficam para **depois da loja pronta e no ar**.

## 🔗 Relacionado

- [[06 - Catálogo e Produtos]]
- [[08 - Segurança]]
- [[02 - Escopo e Requisitos]]
- [[12 - Fiscal, Operações e Pós-venda]]
- [[13 - Registro de Decisões (ADR)]]
