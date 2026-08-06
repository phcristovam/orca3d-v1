---
tags: [protocolo-0, tecnica, dados, banco-de-dados]
categoria: Técnica
criado: 2026-06-10
---

# 04 — Modelagem de Dados

← [[00 - Protocolo 0 (Índice)]]

---

## 🗃️ Entidades Principais

> ✅ **Com o Medusa (ADR-005), o schema do core é dele** (products, variants, carts, orders, customers, payments etc. — gerenciado pelas migrations do framework). Esta página passa a documentar **o modelo conceitual** e **as extensões custom** que faremos.

```
Cliente ──< Endereço
Cliente ──< Pedido ──< ItemPedido >── Produto
Produto ──< VarianteProduto
Produto >── Categoria
Pedido ──── Pagamento (Abacate Pay)
Pedido ──── Envio
Pedido ──── NotaFiscal (extensão custom)
```

> ❌ **Removido do MVP (ADR-006):** `OrçamentoPersonalizado`/`custom_quotes` — não há mais fluxo de briefing; todos os produtos são padrão com produção D+3.

## 📋 Esquema das Tabelas (resumo)

### Cliente (`customers`)
| Campo | Tipo | Notas |
|-------|------|-------|
| id | uuid PK | |
| nome | text | |
| email | text UNIQUE | usado no login |
| senha_hash | text | bcrypt/argon2 — **nunca senha pura** |
| telefone | text? | |
| cpf_cnpj | text? | criptografado em repouso, ver [[09 - Dados e LGPD]] |
| criado_em / atualizado_em | timestamp | |

### Produto (`products`)
| Campo | Tipo | Notas |
|-------|------|-------|
| id | uuid PK | |
| slug | text UNIQUE | URL amigável |
| nome | text | |
| descricao | text | markdown/rich text |
| categoria_id | FK | |
| preco_base | decimal | em centavos (int) para evitar erro de float |
| imagens | json[] | URLs no R2/S3 |
| ativo | boolean | soft toggle de publicação |
| tempo_producao_dias | int | padrão 3 (D+3 úteis), exibido na página do produto |

### VarianteProduto (`product_variants`)
| Campo | Tipo | Notas |
|-------|------|-------|
| id | uuid PK | |
| produto_id | FK | |
| nome | text | ex: "Vermelho / PLA / 15cm" |
| atributos | json | `{cor, material, tamanho}` |
| preco_extra | int (centavos) | adicional sobre preço base |
| estoque | int | para itens prontos |
| sku | text UNIQUE | |

### Pedido (`orders`)
| Campo | Tipo | Notas |
|-------|------|-------|
| id | uuid PK | |
| numero | serial | número curto amigável (#1042) |
| cliente_id | FK | |
| status | enum | ver máquina de estados abaixo |
| subtotal / frete / desconto / total | int (centavos) | |
| endereco_entrega | json snapshot | imutável após criação |
| criado_em | timestamp | |

### Pagamento (`payments`)
| Campo | Tipo | Notas |
|-------|------|-------|
| id | uuid PK | |
| pedido_id | FK | |
| metodo | enum | pix (Abacate Pay), cartao (futuro) |
| gateway_id | text | id externo (Abacate Pay / MP) |
| status | enum | pendente, aprovado, recusado, estornado |
| valor | int (centavos) | |

### NotaFiscal (`invoices`) — extensão custom
| Campo | Tipo | Notas |
|-------|------|-------|
| id | uuid PK | |
| pedido_id | FK | |
| numero / serie / chave_acesso | text | dados da NF-e autorizada |
| status | enum | pendente, autorizada, cancelada, erro |
| xml_url / danfe_url | text | armazenados no R2/S3 |
| emitida_em | timestamp | |

> Ver fluxo fiscal em [[12 - Fiscal, Operações e Pós-venda]] — NF-e emitida após confirmação de pagamento, antes da expedição. No MVP a emissão é manual (portal SEFAZ); esta tabela registra os dados para anexar ao pedido.

## 🔄 Máquina de Estados do Pedido

```
AGUARDANDO_PAGAMENTO → PAGO → EM_PRODUCAO → ENVIADO → ENTREGUE
        │                │
        ▼                ▼
     CANCELADO       CANCELADO (estorno)
```

**Regras:**
- Cancelamento pelo cliente: apenas até `PAGO` (antes de `EM_PRODUCAO`)
- `EM_PRODUCAO` = início do prazo de **3 dias úteis** (ADR-006); produção só começa após pagamento confirmado
- Toda transição gera evento (subscriber do Medusa) → auditoria + notificação por e-mail

## 🧭 Decisões de Dados

> ✅ **Schema gerenciado pelo Medusa (ADR-005):** products, variants, carts, orders, customers, payments e estoque são tabelas do core do Medusa, com migrations do próprio framework. As regras abaixo orientam **nossas extensões custom** (NotaFiscal, e quaisquer campos adicionais via Module Links).

1. **Valores monetários em centavos (inteiros)** — convenção do Medusa também
2. **Soft delete** — o Medusa já usa `deleted_at` no core; manter o padrão nas extensões
3. **Snapshots no pedido** — o Medusa congela preço/itens no pedido; endereço idem
4. **Auditoria** — usar eventos/subscribers do Medusa para registrar transições sensíveis
5. **Migrations versionadas** — via CLI do Medusa (`medusa db:migrate`); nada de alteração manual no banco
6. **Backups diários automáticos** — ver [[10 - Infraestrutura e Deploy]]
7. **CPF criptografado em repouso** — campo sensível, ver [[09 - Dados e LGPD]]

## 🔗 Relacionado

- [[03 - Arquitetura e Stack Tecnológica]]
- [[09 - Dados e LGPD]]
