---
tags: [protocolo-0, operacao, lgpd, privacidade]
categoria: Operação
criado: 2026-06-10
---

# 09 — Dados e LGPD

← [[00 - Protocolo 0 (Índice)]]

---

## ⚖️ Contexto

A loja coletará dados pessoais de clientes brasileiros → **LGPD (Lei 13.709/2018) se aplica integralmente**. Conformidade desde o dia 1 é mais barata que adequação posterior.

## 📊 Inventário de Dados Pessoais

| Dado | Finalidade | Base legal | Retenção |
|------|-----------|------------|----------|
| Nome, e-mail | Cadastro, comunicação do pedido | Execução de contrato | Enquanto a conta existir |
| Telefone/WhatsApp | Contato sobre pedido/orçamento | Execução de contrato | Idem |
| CPF | Nota fiscal, antifraude | Obrigação legal | Prazo fiscal (5 anos) |
| Endereço | Entrega | Execução de contrato | Idem pedido |
| Histórico de pedidos | Suporte, garantia | Execução de contrato | 5 anos |
| Dados de navegação/analytics | Melhoria da loja | Consentimento / legítimo interesse | 13 meses máx |
| E-mail p/ marketing | Newsletter, ofertas | **Consentimento explícito (opt-in)** | Até revogação |

**O que NÃO coletamos:** dados de cartão (ficam no gateway), dados sensíveis (saúde, religião etc.), dados de menores sem consentimento dos responsáveis.

## 🛠️ Medidas Técnicas

- Criptografia em trânsito (TLS) e em repouso (disco do banco + campos sensíveis como CPF)
- Minimização: cada formulário pede **apenas o necessário**
- Pseudonimização em ambientes de teste — **nunca dados reais em dev/staging**
- Logs sem dados pessoais desnecessários
- Controle de acesso: só admin acessa dados de clientes, com auditoria

## 👤 Direitos dos Titulares (implementar no painel do cliente)

| Direito | Implementação |
|---------|---------------|
| Acesso | "Baixar meus dados" (export JSON/PDF) |
| Correção | Edição de perfil |
| Exclusão | "Excluir minha conta" → anonimização (pedidos ficam para obrigação fiscal, dissociados) |
| Revogação de consentimento | Unsubscribe em 1 clique + toggle no perfil |
| Portabilidade | Mesmo export de acesso |

Canal de contato do encarregado (DPO): e-mail dedicado, ex. `privacidade@layerstudio.com.br`, com SLA de resposta de 15 dias.

## 📜 Documentos Obrigatórios (antes do lançamento)

- [ ] **Política de Privacidade** — linguagem clara, listando o inventário acima
- [ ] **Termos de Uso** — regras de compra, personalizados, prazos, estornos, arrependimento (CDC art. 49 + Decreto 7.962/2013; políticas detalhadas em [[12 - Fiscal, Operações e Pós-venda]])
- [ ] **Política de Cookies** + banner de consentimento (cookies não essenciais só após opt-in)
- [ ] **Política de Trocas e Devoluções**
- [ ] Registro de operações de tratamento (ROPA simplificado)
- [ ] Registro de incidentes (obrigatório guardar 5 anos — Res. CD/ANPD 15/2024)

## 🍪 Cookies e Analytics

- Preferir analytics privacy-first (**Plausible/Umami**) → sem cookies de tracking, banner simplificado
- Se usar GA4/Meta Pixel: consentimento prévio obrigatório via banner com opção real de recusa

## 🚨 Plano de Resposta a Incidente de Dados

> 📌 **Regulamento oficial:** Resolução **CD/ANPD nº 15/2024** — comunicação à ANPD **e aos titulares** em até **3 dias úteis** do conhecimento de incidente com risco/dano relevante. **Agentes de pequeno porte** (MEI/ME) têm **prazo em dobro (6 dias úteis)**. Obrigatório manter **registro de todos os incidentes por no mínimo 5 anos**.

1. **Detectar e conter** (revogar credenciais, isolar sistema)
2. **Avaliar**: quais dados, quantos titulares, risco
3. **Comunicar ANPD e titulares** se risco relevante (prazo legal: 3 dias úteis; 6 se pequeno porte)
4. **Corrigir** a causa raiz
5. **Documentar** tudo (relatório do incidente — guardar 5 anos)

## 🔗 Relacionado

- [[08 - Segurança]]
- [[04 - Modelagem de Dados]]
