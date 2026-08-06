---
tags: [protocolo-0, operacao, fiscal, nfe, pos-venda]
categoria: Operação
criado: 2026-06-10
---

# 12 — Fiscal, Operações e Pós-venda

← [[00 - Protocolo 0 (Índice)]]

---

## 🧾 Nota Fiscal (NF-e) — obrigatória na prática

> ⚠️ **Ponto crítico que não pode faltar no MVP:** mesmo MEI sendo dispensado de emitir NF para pessoa física (LC 123/2006), **Correios e transportadoras exigem NF-e (DANFE) ou declaração de conteúdo para transporte**, e envios interestaduais podem ser **retidos em barreiras fiscais** sem nota. Conclusão: **emitir NF-e em toda venda**.

### Regras
| Situação | Obrigação |
|----------|-----------|
| Empresa ME/EPP (não-MEI) | NF-e obrigatória em **toda** venda |
| MEI → pessoa física | Dispensado por lei, mas **necessário p/ envio** (recomendado emitir sempre) |
| MEI → pessoa jurídica | NF-e obrigatória |

Requisito: **certificado digital A1** para emissão automatizada.

### Emissores / APIs (candidatos)
| Solução | Tipo | Custo aprox. | Observação |
|---------|------|--------------|------------|
| **Bling** | ERP | ~R$ 75/mês | NF-e **ilimitada** + estoque + expedição + API em todos os planos |
| **Tiny (Olist)** | ERP | ~R$ 49/mês | NF-e + integrações + API aberta |
| Focus NFe | API pura | ~R$ 49,90/mês | Emissão embutida no nosso sistema |
| NFE.io | API pura | ~R$ 49/mês | Por faixas de volume |
| eNotas | API pura | ~R$ 99/mês | Integra com gateways |

> ✅ **Recomendação (atualizada — regime MEI confirmado, ver ADR-001/ADR-002 em [[13 - Registro de Decisões (ADR)]]):** estratégia faseada —
> 1. **Lançamento:** emissor gratuito da SEFAZ / NFA-e (custo zero, manual)
> 2. **Tração (1+ venda/dia):** **Bling** (R$ 75/mês, NF-e ilimitada + estoque + expedição)
> 3. **Escala:** reavaliar API embutida (Focus NFe é mais barata que eNotas no nosso volume)
>
> 📌 **Pré-requisitos MEI para NF-e (fazer já na Fase 0):** credenciamento na SEFAZ estadual + certificado digital e-CNPJ A1 (~R$ 200–250/ano). Alternativa sem certificado: NFA-e no site da SEFAZ (estados que oferecem).

### Fluxo fiscal no pedido
```
Pagamento confirmado ──► Emitir NF-e (automático ou 1 clique no admin)
        │
        ▼
DANFE impressa/anexada ao pacote ──► Etiqueta de envio ──► Despacho
```

## 🏭 Operação de Produção (fila de impressão)

Particularidade do negócio: o "estoque" muitas vezes é **capacidade de produção**, não prateleira.

- **Fila de produção** visível no admin: pedidos pagos ordenados por data/prazo prometido
- Capacidade diária estimada (horas de impressora) → usada para calcular o **prazo exibido na loja**
- Status interno por item: `na fila → imprimindo → pós-processamento → controle de qualidade → pronto`
- Falha de impressão = evento registrado (retrabalho impacta prazo; avisar cliente se atrasar)
- Foto de aprovação para personalizados **antes do envio** (reduz devolução e disputa)

## 📦 Embalagem e Expedição

- Padrão de embalagem definido por tipo de peça (frágil/normal) + proteção (papel kraft, espuma)
- Unboxing como marketing: cartão de agradecimento + cupom de recompra
- Checklist de expedição: peça certa? variação certa? NF-e? etiqueta? código de rastreio lançado no pedido?
- Rastreio enviado automaticamente por e-mail (e WhatsApp futuro)

## 🤝 Atendimento ao Cliente (SAC)

| Canal | SLA alvo |
|-------|----------|
| E-mail (`contato@`) | 24h úteis |
| WhatsApp Business | 4h úteis (horário comercial) |
| Formulário no site | 24h úteis |

- FAQ pública: prazos, materiais, cuidados com peças 3D, trocas, personalização
- Macros/respostas padrão para perguntas recorrentes
- Reclame Aqui: monitorar e responder desde o lançamento

## 🔁 Trocas, Devoluções e Arrependimento (CDC)

| Caso | Política |
|------|----------|
| **Pronta entrega — arrependimento (CDC art. 49)** | 7 dias corridos após recebimento, devolução integral, frete de retorno por nossa conta |
| **Defeito de fabricação (CDC art. 26)** | 90 dias para reclamar; reimpressão ou reembolso |
| **Personalizado — arrependimento** | **Mitigado**: produto feito sob especificação do cliente; aviso claro e destacado **antes** do checkout (jurisprudência diverge — a informação prévia é o fator decisivo) |
| **Personalizado — defeito ou divergência do aprovado** | Reimpressão sem custo |

- Decreto 7.962/2013 (Lei do E-commerce): o arrependimento deve poder ser exercido **pelo mesmo meio da compra** (botão/fluxo no site, não só e-mail)
- Logística reversa via Melhor Envio (etiqueta de devolução)
- Toda política publicada na página **Trocas e Devoluções** — ver [[09 - Dados e LGPD]]

## 📊 Métricas de Operação (pós-lançamento)

- Prazo prometido × prazo real de produção
- Taxa de falha de impressão / retrabalho
- Taxa de devolução e motivo
- NPS / avaliação pós-entrega (e-mail automático D+7)

## 🔗 Relacionado

- [[07 - Pagamentos e Checkout]]
- [[09 - Dados e LGPD]]
- [[02 - Escopo e Requisitos]]
