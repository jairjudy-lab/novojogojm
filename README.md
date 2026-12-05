# JM DRUMS CHALLENGE V2.0

**TOQUE. EVOLUA. TORNE-SE UMA LENDA.**

Plataforma web musical, simulador realista de bateria acústica, desafios rítmicos, educação musical, colecionismo virtual e catálogo integrado oficial da **JM DRUMS ABC**.

---

## Arquitetura

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React.
- **Áudio & MIDI:** Motor Web Audio API de baixa latência (síntese acústica dedicada + suporte a samples reais importados pelo administrador + metrônomo e acompanhamento original) e Web MIDI API com sensibilidade à velocidade.
- **Armazenamento Dual:**
  - **Camada Local:** `LocalStorage` e `IndexedDB` para preferências, calibração, mapeamento de teclado, gravações locais, progresso offline e recordes pessoais.
  - **Camada Online:** PostgreSQL (Supabase) + Express / Netlify Functions (`/api/*`) com validação de sessões de jogo, verificação matemática de pontuação, rate limiting e painel administrativo autenticado.

---

## Variáveis de Ambiente

Copie `.env.example` para `.env` em desenvolvimento local e configure no Netlify em produção:

- `ADMIN_PASSWORD` ou `ADMIN_PASSWORD_HASH`: Credencial administrativa validada apenas no servidor (obrigatória para liberar o Painel Administrativo).
- `SESSION_SECRET`: Chave HMAC opcional para tokens de sessão (gera chave CSPRNG em memória se omitida).
- `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`: Credenciais do projeto Supabase para habilitar rankings online, campeonatos oficiais, catálogo compartilhado e auditoria administrativa.
- `CATALOG_ALLOWED_HOSTS`: Lista opcional separada por vírgula com domínios autorizados para importação de feed JSON.

---

## Banco de Dados (Supabase / PostgreSQL)

1. Crie um projeto no Supabase.
2. Execute o script SQL em `supabase/migrations/001_initial_schema.sql` no SQL Editor do Supabase.
3. Configure `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` nas variáveis de ambiente.

---

## Scripts Disponíveis

```bash
npm ci           # Instalação limpa a partir do package-lock.json
npm run dev      # Servidor integrado Node.js + Vite na porta 3000
npm run lint     # Verificação estática TypeScript (tsc --noEmit)
npm test         # Suíte de testes unitários e de integração (Vitest)
npm run build    # Build de produção em dist/
npm start        # Inicialização em produção (node server.ts)
```

---

## Publicação no GitHub e Netlify

1. Faça commit de todos os arquivos (exceto `.env` e `node_modules`) e envie ao seu repositório GitHub.
2. No Netlify, conecte o repositório. O arquivo `netlify.toml` já define:
   - Node.js 22 (`NODE_VERSION = "22"` e `.nvmrc`)
   - Comando de build: `npm run build`
   - Diretório de publicação: `dist`
   - Diretório de funções: `netlify/functions` (esbuild)
   - Redirecionamento prioritário de `/api/*` para `/.netlify/functions/api/:splat` antes do fallback SPA `/* -> /index.html`
3. Configure as variáveis de ambiente (`ADMIN_PASSWORD` / `ADMIN_PASSWORD_HASH`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) no painel do Netlify e faça o deploy.
