---
tags: [protocolo-0, produto, catalogo]
categoria: Produto
criado: 2026-06-10
atualizado: 2026-07-11
---

# 06 — Catálogo e Produtos

← [[00 - Protocolo 0 (Índice)]]

---

## 🗂️ Estrutura do Catálogo

> ✅ **ADR-006:** catálogo de tipo único — **e-commerce padrão, tudo produzido sob demanda com prazo fixo de 3 dias úteis** antes do envio. Sem fluxo de briefing/orçamento no MVP.
> ✅ **ADR-010:** catálogo **sem categorias e sem filtros** no MVP — poucos produtos, navegação simples. Apenas um **campo de busca por texto** (nome/palavras-chave).

| Aspecto | Definição |
|------|-----------|
| **Modelo** | Compra direta → produção sob demanda (D+3 úteis) → envio |
| **Organização** | **Vitrine única**, sem categorias. Todos os produtos numa listagem só |
| **Descoberta** | **Campo de busca por texto** (nome + palavras-chave). Sem filtros por material, cor, preço ou prazo no MVP |
| **Comunicação do prazo** | Badge/destaque em toda página de produto, carrinho, checkout e e-mails: *"Produzido sob demanda — enviado em até 3 dias úteis"* |
| **Personalização leve** | Via opção de **cores** no produto (opcional, definida manualmente por produto) |
| **Sob medida (briefing livre)** | Fora do site — atendimento via **WhatsApp**. Preço combinado direto com o cliente |

> 💡 Categorias e filtros ficam como **evolução futura**: quando o número de produtos crescer a ponto da vitrine única ficar difícil de navegar, aí sim reintroduzimos.

## 📦 Anatomia de um Produto

Ao cadastrar um produto no admin, ele carrega:

1. **Identidade**: nome, slug, **palavras-chave** (para a busca)
2. **Descrição**: texto livre do produto
3. **Mídia**: até **10 fotos** por produto (**sem mínimo obrigatório** — sobe quantas tiver), vídeo curto opcional
4. **Cores (opcional)**: campo onde **eu defino manualmente** quais cores aquele produto tem disponível. Se o produto não tem variação de cor, deixo em branco
5. **Preço**: **definido manualmente** por nós no cadastro do produto (ver abaixo)
6. **Produção**: prazo fixo D+3 úteis (padrão da loja, exibido com transparência)
7. **Especificações**: dimensões, peso, cuidados
8. **Status**: rascunho / ativo / pausado (controla se aparece na vitrine)

## 💰 Precificação

> ✅ **ADR-010:** o preço é **inserido manualmente por nós** no momento de criar o produto no admin. A plataforma **não calcula** preço automaticamente — nós é quem decidimos o valor de cada peça e digitamos no cadastro.

- **Produtos do catálogo** → preço manual, definido no cadastro do produto
- **Peças sob medida (briefing livre)** → **fora do site**, preço combinado com o cliente via **WhatsApp**

## 🛠️ Fluxo de Compra (padrão, com produção sob demanda)

```
Cliente compra ──► Pagamento confirmado (Pix Abacate Pay)
        │
        ▼
PRODUÇÃO (até 3 dias úteis) ──► NF-e + etiqueta ──► ENVIO ──► rastreio ao cliente
```

> 💡 Pedidos sob medida (briefing livre) ficam **fora do site**: cliente fala no **WhatsApp**, preço e prazo combinados diretamente. Se a demanda crescer, avaliamos formalizar no sistema numa fase futura.

## 🖼️ Padrão de Fotografia

- Fundo neutro consistente (cinza claro ou gradiente suave da marca)
- **Até 10 fotos** por produto — **sem mínimo obrigatório**; suba quantas tiver disponíveis
- Sugestão de ângulos quando possível: frontal, perspectiva, detalhe, escala (com objeto de referência)
- Formato WebP/AVIF, otimizadas (< 200 KB cada na exibição)
- Nomenclatura: `produto-slug-01.webp`

## 🔍 Busca

> ✅ **ADR-010:** **apenas busca por texto** no MVP. Sem categorias, sem filtros de material/cor/preço/prazo, sem ordenação avançada.

- Campo único de **busca por texto** (nome + palavras-chave do produto)
- Filtros e ordenação avançada → evolução futura, quando o catálogo crescer

## 🔗 Relacionado

- [[05 - Design System e Identidade Visual]]
- [[04 - Modelagem de Dados]]
- [[07 - Pagamentos e Checkout]]
- [[13 - Registro de Decisões (ADR)]]
