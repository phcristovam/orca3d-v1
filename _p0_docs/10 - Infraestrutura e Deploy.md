---
tags: [protocolo-0, execucao, infraestrutura, deploy]
categoria: Execução
criado: 2026-06-10
---

# 10 — Infraestrutura e Deploy

← [[00 - Protocolo 0 (Índice)]]

---

## ☁️ Hospedagem (decidida — ADR-009)

> ✅ **Tudo no Railway** (backend Medusa + storefront Next.js + Postgres + Redis). Uma conta, uma fatura, gestão simples. Cloudflare entra na frente apenas como DNS + segurança + storage de imagens (papéis distintos, ver abaixo). Vercel e Replit descartados (ver [[13 - Registro de Decisões (ADR)]]).

| Componente | Onde | Custo aprox. |
|-----------|------|--------------|
| Backend Medusa (API + admin) | **Railway** | ~US$ 5–10/mês |
| Storefront Next.js | **Railway** | ~US$ 3–5/mês |
| PostgreSQL | **Railway** | incluso/uso |
| Redis | **Railway** | ~US$ 1–3/mês |
| Imagens/arquivos | **Cloudflare R2** (sem custo de egress) | ~grátis no início |
| DNS + WAF + CDN | **Cloudflare** | grátis |
| E-mail transacional | **Resend** | grátis (3k/mês) |

> 💰 Custo total estimado do site no ar: **~US$ 10–15/mês** (~R$ 55–85).

### 🟠 Papéis da Cloudflare (serviços distintos)

| Serviço | Função | Obrigatório? |
|---------|--------|--------------|
| **DNS** | Roteia `layerstudio.com.br` → Railway | ✅ Sim |
| **WAF + CDN (proxy)** | Anti-DDoS/bot + cache global + HTTPS automático | ✅ Sim (grátis, alto valor) |
| **R2** | Armazena as fotos dos produtos (Medusa serve daqui) | ✅ Sim |
| ~~Pages~~ | Hospedar storefront | ❌ Não — storefront fica no Railway |

## 🌍 Ambientes

| Ambiente | Branch | URL | Banco |
|----------|--------|-----|-------|
| **Produção** | `main` | layerstudio.com.br | DB produção (Railway) |
| **Staging** | `staging`/PRs | subdomínio Railway | DB staging (dados fake) |
| **Local** | — | localhost | Docker (Postgres + Redis) |

**Regra:** nada vai para `main` sem passar por PR + staging. Nunca dados reais fora de produção.

## 🔄 CI/CD (GitHub Actions + Railway)

```
push/PR ──► Lint + Typecheck ──► Testes ──► Build
                                              │
                              PR/staging: deploy automático (Railway)
                                              │
                          merge main: deploy produção automático
                                              │
                            migrations Medusa rodam no deploy
```

- [ ] Pipeline falha = não deploya (gate obrigatório)
- [ ] Migrations Medusa (`medusa db:migrate`) aplicadas automaticamente no deploy
- [ ] Rollback: revert do commit + redeploy (Railway mantém histórico de deploys)

## 💾 Backups

| O quê | Frequência | Retenção | Teste |
|-------|-----------|----------|-------|
| Banco (dump completo) | Diário automático | 30 dias | Restore mensal em staging |
| Arquivos R2 | Versionamento do bucket | 30 dias | — |
| Código | Git (GitHub) | ∞ | — |

## 📈 Monitoramento

- **Uptime**: UptimeRobot/BetterStack (ping a cada 1–5 min + alerta)
- **Erros**: Sentry (front + back)
- **Performance**: Lighthouse CI + métricas do Railway
- **Logs**: estruturados (JSON), retenção 30 dias

## 🌐 Domínio e DNS

- [ ] Registrar `layerstudio.com.br` (Registro.br)
- [ ] DNS na Cloudflare (proxy ativo = WAF grátis)
- [ ] E-mail no domínio (Google Workspace ou Zoho) — `contato@`, `privacidade@`
- [ ] SPF, DKIM e DMARC configurados (entregabilidade dos e-mails transacionais)

## 🔗 Relacionado

- [[03 - Arquitetura e Stack Tecnológica]]
- [[08 - Segurança]]
- [[11 - Roadmap e Fases]]
