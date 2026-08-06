---
tags: [protocolo-0, produto, design, glassmorphism, design-system]
categoria: Produto
criado: 2026-06-10
---

# 05 — Design System e Identidade Visual

← [[00 - Protocolo 0 (Índice)]]

---

## 🎨 Direção Visual

> **Minimalismo + Glassmorphism.** O produto 3D é o protagonista; a interface é o palco — limpa, translúcida, com profundidade sutil.

### Princípios
1. **Menos é mais** — muito espaço negativo, poucos elementos por tela
2. **Glassmorphism funcional** — blocos de vidro com propósito (cards, navbar, modais), nunca como enfeite em tudo
3. **Hierarquia clara** — uma ação principal por tela
4. **Fotos primeiro** — fotografia de produto de alta qualidade com fundo neutro é o pilar da loja (ver [[06 - Catálogo e Produtos]])
5. **Acessível por padrão** — contraste, foco e toque corretos antes de qualquer floreio

---

## 🪪 Fundamento de Marca

> ⚠️ **ADR-007 em aberto:** a identidade visual real da Layer Studio (logo, paleta definitiva) ainda não foi formalizada. Os valores abaixo são **provisórios** e o sistema é **token-driven** — trocar o accent definitivo = alterar **uma** variável.

| Item | Status | Notas |
|------|--------|-------|
| Logo (principal + símbolo) | ⏳ pendente | versões: full color, monocromática, favicon |
| Cor accent | 🟡 provisória `#7C6FFF` | validar com a marca |
| Tom de voz | ✅ definido | direto, próximo, sem "marketês"; PT-BR |
| Favicon / OG image | ⏳ pendente | gerar a partir do símbolo |

---

## 🎨 Tokens de Cor

Semânticos (não usar hex solto no código — sempre o token). Suporte a **dark e light** via CSS variables + `next-themes`.

| Token | Dark | Light | Uso |
|-------|------|-------|-----|
| `--bg-base` | `#0E0F12` | `#F5F6F8` | fundo geral |
| `--bg-elevated` | `#16181D` | `#FFFFFF` | superfícies sólidas (não-glass) |
| `--bg-gradient` | violeta→azul profundo | violeta claro→branco | atmosfera atrás do glass |
| `--glass-fill` | `rgba(255,255,255,0.08)` | `rgba(255,255,255,0.55)` | preenchimento do vidro |
| `--glass-border` | `rgba(255,255,255,0.18)` | `rgba(255,255,255,0.65)` | borda do vidro |
| `--text-primary` | `#FFFFFF` | `#16181D` | títulos |
| `--text-secondary` | `rgba(255,255,255,0.65)` | `rgba(22,24,29,0.65)` | descrições |
| `--text-muted` | `rgba(255,255,255,0.45)` | `rgba(22,24,29,0.45)` | legendas, placeholders |
| `--accent` | `#7C6FFF` | `#6A5CF0` | botões, links, destaques |
| `--accent-hover` | `#8E82FF` | `#5A4CE0` | estado hover do accent |
| `--accent-contrast` | `#FFFFFF` | `#FFFFFF` | texto sobre o accent |
| `--success` | `#3DDC97` | `#1FA971` | confirmações |
| `--warning` | `#FFB454` | `#C77A1A` | avisos (ex.: prazo) |
| `--danger` | `#FF5C72` | `#D93651` | erros |
| `--focus-ring` | `rgba(124,111,255,0.6)` | mesmo | anel de foco (a11y) |

**Regras de cor:**
- ⚠️ Branco sobre `--accent` rende ~3.9:1 → usar accent como fundo de botão apenas com **texto grande/bold** (≥16px 600); para texto pequeno colorido, usar `--accent` sobre fundo escuro (passa em AA)
- Estados (`success`/`warning`/`danger`) sempre acompanhados de **ícone + texto**, nunca cor sozinha (daltonismo)
- Light mode do glass usa fill mais opaco (0.55) — vidro escuro não funciona em fundo claro

---

## 📏 Espaçamento, Raio e Elevação

### Escala de espaçamento (base 4px)
`4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96px` → tokens `space-1 … space-9`. **Tudo** (padding, gap, margin) sai dessa escala — nada de valores arbitrários.

### Raio de borda
| Token | Valor | Uso |
|-------|-------|-----|
| `radius-sm` | 8px | inputs, badges |
| `radius-md` | 12px | botões |
| `radius-lg` | 20px | cards glass, modais |
| `radius-full` | 9999px | pills, avatares |

### Elevação (sombras)
| Token | Valor | Uso |
|-------|-------|-----|
| `shadow-sm` | `0 2px 8px rgba(0,0,0,0.08)` | hover sutil |
| `shadow-glass` | `0 8px 32px rgba(0,0,0,0.12)` | blocos de vidro |
| `shadow-pop` | `0 16px 48px rgba(0,0,0,0.20)` | modais, drawers |

---

## 🧊 Glassmorphism — Receita e Tiers

```css
.glass {
  background: var(--glass-fill);
  backdrop-filter: blur(16px) saturate(160%);
  -webkit-backdrop-filter: blur(16px) saturate(160%);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-glass);
}
```

**Tiers de blur** (não usar blur aleatório):
- `glass-subtle` → `blur(8px)` — navbar, barras finas
- `glass-base` → `blur(16px)` — cards, painéis
- `glass-strong` → `blur(24px)` — modais sobre conteúdo denso

**Regras de uso:**
- Glass precisa de **fundo com conteúdo atrás** (gradiente/imagem) para o efeito existir
- Garantir contraste de texto ≥ **4.5:1** mesmo sobre o vidro (testar sobre a área mais clara do fundo)
- **Fallback** sem `backdrop-filter`: fundo sólido semi-transparente (`@supports not (backdrop-filter: blur())`)
- **Evitar glass sobre glass** (empilhamento polui e pesa o render)

> 🚦 **Orçamento de performance (crítico — meta LCP < 2s, ver [[02 - Escopo e Requisitos]]):** `backdrop-filter` é caro em GPU. Limite: **máx. 2–3 superfícies glass visíveis simultaneamente**. Em listas longas (catálogo), o `ProductCard` usa fundo sólido `--bg-elevated`, **não** glass. Glass fica para navbar, modais, drawer e painel do produto.

---

## ✍️ Tipografia

Carregar via `next/font` (self-host, sem layout shift).

| Uso | Fonte | Peso | Line-height |
|-----|-------|------|-------------|
| Títulos | **Space Grotesk** ou **Sora** | 600–700 | 1.1–1.2 |
| Corpo | **Inter** | 400–500 | 1.5 |
| Preços/números | Inter (`tabular-nums`) | 600 | 1.2 |

**Escala tipográfica** (mobile-first, px):
| Token | Tamanho | Uso |
|-------|---------|-----|
| `text-xs` | 12 | legendas, labels |
| `text-sm` | 14 | corpo secundário |
| `text-base` | 16 | corpo padrão |
| `text-lg` | 20 | subtítulos |
| `text-xl` | 28 | títulos de seção |
| `text-2xl` | 40 | título de página |
| `text-3xl` | 56 | hero |

---

## 🔣 Iconografia

- **Lucide** (`lucide-react`) — pareia nativamente com shadcn/ui, traço fino combina com o minimalismo
- Tamanhos: 16 / 20 / 24px · traço 1.5–2px · cor herda do texto (`currentColor`)
- Ícone nunca sozinho em ação interativa sem `aria-label`

---

## 🧩 Componentes do Design System

Base **shadcn/ui** customizada com nossos tokens.

| Componente | Variantes / notas |
|-----------|-------------------|
| `Button` | `primary` (fundo accent) · `ghost` · `glass` · `danger`; tamanhos sm/md/lg |
| `GlassCard` `GlassNav` `GlassModal` `GlassDrawer` | superfícies de vidro (tiers acima) |
| `ProductCard` | foto grande + nome + preço — **fundo sólido**, não glass (performance) |
| `PriceTag` | `tabular-nums`, formato BRL `R$ 1.234,56` |
| `VariantSelector` | cor (swatch) / material / tamanho; estado selecionado claro |
| `Badge` | neutro / `success` / `warning` (usado no **prazo D+3**) / `danger` |
| `Input` `Select` `Textarea` | foco com `--focus-ring`; erro com texto + ícone |
| `Toast` | feedback de ação (adicionou ao carrinho, erro) |
| `Skeleton` | loading de catálogo/produto |
| `EmptyState` | carrinho vazio, busca sem resultado |

### Estados interativos (obrigatório em todo componente clicável)
| Estado | Tratamento |
|--------|-----------|
| `hover` | accent → `--accent-hover`; card → `shadow-sm` + leve elevação |
| `active` | leve `scale(0.98)` |
| `focus-visible` | anel `--focus-ring` de 2px (nunca remover outline sem substituir) |
| `disabled` | opacidade 0.5 + `cursor: not-allowed` |
| `loading` | spinner/skeleton; botão desabilita e mostra progresso |

### Estados de tela (não esquecer)
- **Vazio**: carrinho vazio, catálogo/busca sem resultado → ilustração leve + CTA
- **Carregando**: skeleton nos cards e na página de produto
- **Erro**: falha de rede/checkout → mensagem clara + ação de retry

---

## 📐 Layout por Página

### Home
- Hero minimalista: foto de produto + frase curta + **CTA único**
- Faixa de categorias em cards glass
- Destaques / mais vendidos em grid
- Bloco institucional curto ("Feito sob demanda em até 3 dias úteis") reforçando confiança
- (Sem funil de personalizados — ADR-006; contato sob medida via rodapé/WhatsApp)

### Catálogo
- Grid responsivo (2 col mobile → 4 col desktop)
- `ProductCard`: foto grande, nome, preço, **badge de prazo D+3** — nada mais
- Filtros em painel glass lateral (desktop) / drawer (mobile)

### Página de Produto
- Galeria de imagens dominante (≈60% da tela em desktop)
- Painel glass: nome, `PriceTag`, `VariantSelector`, **badge D+3**, CTA "Adicionar ao carrinho"
- Abas discretas: descrição · especificações · prazo & envio · cuidados

### Checkout
- Layout focado, distrações mínimas; resumo do pedido em card glass lateral fixo
- Detalhes de fluxo em [[07 - Pagamentos e Checkout]]

---

## 🌀 Movimento

- Transições suaves de **150–250ms** (`ease-out`)
- Hover em cards: leve elevação + sombra (evitar aumentar blur em lista — custo de GPU)
- **Sem animações gratuitas** — movimento apenas como feedback
- Respeitar `prefers-reduced-motion` (desligar transições não essenciais)

---

## ♿ Acessibilidade (WCAG 2.1 AA — checklist)

- [ ] Contraste de texto ≥ 4.5:1 (≥ 3:1 para texto grande/UI), **inclusive sobre vidro**
- [ ] Foco visível em todo elemento interativo (`--focus-ring`)
- [ ] Alvos de toque ≥ **44×44px** no mobile
- [ ] Navegação completa por teclado (tab order lógico, sem armadilhas)
- [ ] `alt` descritivo em toda imagem de produto
- [ ] Cor nunca é o único indicador (sempre ícone/texto junto)
- [ ] `prefers-reduced-motion` respeitado
- [ ] Labels associadas a inputs; erros anunciados (`aria-live`)

---

## 📱 Responsividade

Mobile-first. Breakpoints: `640 / 768 / 1024 / 1280px`. Navegação mobile via bottom bar ou drawer glass. Imagens responsivas (`next/image`) servidas do Cloudflare R2.

---

## 🛠️ Notas de Implementação

- **Tailwind CSS**: tokens acima mapeados em `tailwind.config` (cores via CSS vars para dark/light) + `@theme`
- **shadcn/ui**: base dos componentes, repintada com nossos tokens
- **next-themes**: alternância dark/light com persistência e sem flash (FOUC)
- **Fontes**: `next/font/google` (self-host) para Inter + Space Grotesk/Sora
- **Storefront Medusa**: partir do Next.js Starter (ver [[03 - Arquitetura e Stack Tecnológica]]) e substituir a camada visual pelos nossos componentes
- Entregável da Fase 1: arquivo de tokens + Storybook leve (ou página `/styleguide`) com os componentes

## 🔗 Relacionado

- [[06 - Catálogo e Produtos]]
- [[03 - Arquitetura e Stack Tecnológica]]
- [[02 - Escopo e Requisitos]]
- [[13 - Registro de Decisões (ADR)]]
