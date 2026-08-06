---
tags: [protocolo-0, fundamentos, requisitos]
categoria: Fundamentos
criado: 2026-06-10
---

# 02 — Escopo e Requisitos

← [[00 - Protocolo 0 (Índice)]]

---

## ✅ Escopo do MVP (Versão 1.0)

O MVP entrega o essencial para vender online com qualidade:

### Vitrine e Catálogo
- [ ] Home minimalista com destaques e blocos glassmorphism
- [ ] Catálogo com grid de produtos, filtros por categoria e busca
- [ ] Página de produto com galeria de fotos, descrição, variações (cor, tamanho, material, gravação)
- [ ] **Comunicação clara do prazo D+3** (produção sob demanda) em produto, carrinho e checkout

### Compra
- [ ] Carrinho persistente
- [ ] Checkout em etapa única ou mínima fricção
- [ ] Pagamento via Pix, cartão de crédito e boleto
- [ ] Cálculo de frete automático (Correios / transportadoras)

### Cliente
- [ ] Cadastro e login (e-mail + senha, login social opcional)
- [ ] Acompanhamento de pedidos (status: produção → enviado → entregue)
- [ ] Histórico de compras

### Administração
- [ ] Painel admin: produtos, pedidos, clientes, estoque
- [ ] Gestão de status de pedido com notificação ao cliente (e-mail)
- [ ] **Emissão de NF-e integrada ou via ERP** (Bling/Tiny) — ver [[12 - Fiscal, Operações e Pós-venda]]
- [ ] Fila de produção (pedidos pagos ordenados por prazo)
- [ ] Relatório básico de vendas

## 🚫 Fora do Escopo do MVP (futuro)

| Item | Fase futura |
|------|-------------|
| Formulário de briefing / orçamento sob medida | v2 (se houver demanda; via WhatsApp até lá) |
| App mobile nativo | v3+ |
| Configurador 3D interativo no navegador | v2 |
| Programa de fidelidade / pontos | v2 |
| Marketplace de criadores terceiros | v3+ |
| Multi-idioma / multi-moeda | v3+ |
| Assinaturas recorrentes | v2 |

## 📋 Requisitos Não-Funcionais

| Requisito | Meta |
|-----------|------|
| Performance | LCP < 2s, Core Web Vitals verdes |
| Disponibilidade | ≥ 99,5% uptime |
| Responsividade | Mobile-first, perfeito de 320px a 4K |
| SEO | SSR/SSG nas páginas públicas, sitemap, meta tags |
| Acessibilidade | WCAG 2.1 nível AA |
| Segurança | HTTPS obrigatório, ver [[08 - Segurança]] |
| LGPD | Conformidade total, ver [[09 - Dados e LGPD]] |

## 🧩 Regras de Negócio Principais

1. **Todos os produtos são produzidos sob demanda** — prazo fixo de **3 dias úteis** de fabricação antes do envio (ADR-006), comunicado em produto, carrinho, checkout e e-mails
2. Produção só inicia **após confirmação de pagamento**
3. Prazo total exibido ao cliente = 3 dias úteis de produção + prazo do frete
4. Pedido cancelável pelo cliente apenas antes do status "Em produção"
5. Frete grátis configurável por valor mínimo de carrinho (parâmetro do admin)

## 🔗 Relacionado

- [[03 - Arquitetura e Stack Tecnológica]]
- [[06 - Catálogo e Produtos]]
