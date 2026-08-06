---
tags: [protocolo-0, operacao, seguranca]
categoria: Operação
criado: 2026-06-10
---

# 08 — Segurança

← [[00 - Protocolo 0 (Índice)]]

---

## 🛡️ Princípios

1. **Security by design** — segurança desde o primeiro commit, não remendo
2. **Menor privilégio** — cada serviço/pessoa acessa só o que precisa
3. **Defesa em camadas** — nenhuma proteção única é suficiente
4. **Não armazenar o que não precisamos** — dado que não existe não vaza

## 🔐 Autenticação e Sessões

| Item | Decisão |
|------|---------|
| Hash de senha | **Argon2id** (ou bcrypt cost ≥ 12) |
| Política de senha | Mínimo 8 caracteres; checar contra listas vazadas (zxcvbn) |
| Sessões | Cookies `HttpOnly` + `Secure` + `SameSite=Lax` |
| Tokens | Curta duração + refresh rotation |
| Login admin | **2FA obrigatório** (TOTP) |
| Rate limiting | Login: 5 tentativas/15min por IP+conta; lockout progressivo |
| Recuperação de senha | Token single-use, expira em 1h, não revela se e-mail existe |

## 🌐 Proteção da Aplicação Web (OWASP Top 10:2025)

> 📌 Lista atualizada em **novembro/2025** (substitui a de 2021). Novidades: **Software Supply Chain Failures** (A03, nova) e **Mishandling of Exceptional Conditions** (A10, nova); SSRF foi incorporado a Broken Access Control. Ref: owasp.org/Top10

| Risco (OWASP 2025) | Mitigação |
|-------|-----------|
| A01 Broken Access Control (inclui SSRF) | Middleware de autorização em TODA rota; checar dono do recurso (`pedido.cliente_id === session.user.id`); não buscar URLs fornecidas pelo usuário sem validação |
| A02 Security Misconfiguration | Headers de segurança, CSP, defaults seguros, sem páginas de debug em produção |
| A03 Software Supply Chain Failures | `npm audit`/Dependabot, lockfile commitado, dependências mínimas e auditadas, CI valida integridade |
| A04 Cryptographic Failures | TLS em tudo, Argon2id p/ senhas, criptografia de campos sensíveis (CPF) |
| A05 Injection (SQL/XSS) | ORM (Prisma) parametrizado — nunca SQL concatenado; escape automático do React + CSP + sanitizar rich text |
| A06 Insecure Design | Threat modeling do checkout e do admin antes de codar |
| A07 Authentication Failures | Ver seção de autenticação acima (rate limit, 2FA, sessões seguras) |
| A08 Software/Data Integrity Failures | Validar assinatura de webhooks; CI/CD com gates; sem `eval`/deserialização insegura |
| A09 Logging & Alerting Failures | Logs estruturados de eventos sensíveis + alertas (ver Auditoria abaixo) |
| A10 Mishandling of Exceptional Conditions | Erros tratados sem vazar stack trace; fail-closed em autorização e pagamento |
| (extra) CSRF | SameSite cookies + tokens CSRF em mutações |
| (extra) Mass Assignment | Validação Zod com whitelist de campos em todo input |
| (extra) Uploads maliciosos | Validar MIME real + extensão, limite de tamanho, armazenar fora do host (R2/S3), nunca executar |

## 🔒 Headers e Transporte

```
HTTPS obrigatório (HSTS, redirect 301 de http)
Content-Security-Policy: restritiva, sem inline scripts
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: mínimo necessário
```

## 💳 Pagamentos (PCI)

- **Nunca** armazenar número de cartão, CVV ou dados sensíveis de pagamento
- Tokenização no client via SDK do gateway (checkout transparente)
- Validar assinatura de todos os webhooks
- Logs de pagamento **sem dados sensíveis** (mascarar tudo)

## 🗝️ Segredos e Configuração

- Variáveis de ambiente — **nunca** segredos no código ou no git
- `.env` no `.gitignore` desde o primeiro commit + `.env.example` sem valores
- Rotação de chaves ao menos a cada 6 meses ou em qualquer suspeita
- Secrets de produção apenas no painel da hospedagem (Railway)

## 🧱 Infraestrutura

- Banco **nunca exposto à internet** (rede privada / IP allowlist)
- Backups criptografados, testados mensalmente (restore real)
- Dependências: `npm audit` / Dependabot ativo, atualizações regulares
- WAF/proxy (Cloudflare) na frente da aplicação: DDoS, bot mitigation, rate limit global
- Painel admin em rota não óbvia + 2FA + (opcional) allowlist de IP

## 📋 Auditoria e Monitoramento

- Log estruturado de eventos sensíveis: login, alteração de pedido, ações admin
- Alertas para: picos de erro, tentativas de login em massa, webhooks inválidos
- Sentry (ou similar) para erros de aplicação
- Plano de resposta a incidentes: identificar → conter → comunicar (ver ANPD em [[09 - Dados e LGPD]]) → corrigir → documentar

## ✅ Checklist Pré-Lançamento

- [ ] HTTPS + HSTS ativos
- [ ] Headers de segurança validados (securityheaders.com nota A)
- [ ] 2FA no admin habilitado
- [ ] Rate limiting testado
- [ ] Webhooks com validação de assinatura
- [ ] `.env` fora do git (verificar histórico!)
- [ ] Backup + restore testados
- [ ] Scan de dependências sem vulnerabilidades críticas
- [ ] Teste básico de penetração (mesmo que manual/checklist OWASP)

## 🔗 Relacionado

- [[09 - Dados e LGPD]]
- [[07 - Pagamentos e Checkout]]
- [[10 - Infraestrutura e Deploy]]
