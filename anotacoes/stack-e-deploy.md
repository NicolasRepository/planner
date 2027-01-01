# Estado atual — stack e deploy

> Observações gerais; confirmar sempre contra o estado real do projeto.
> Preencha as seções abaixo conforme as decisões forem tomadas no seu projeto.

## Alvo de deploy

> Entendimento atual (confirmar contra o estado real); não é promessa.

- **Provedor de deploy:** **Vercel** (detecta Next.js automaticamente).
- **Backend / dados:** **Supabase (Postgres)**, selecionado em tempo de execução
  pela presença das variáveis `NEXT_PUBLIC_SUPABASE_URL` e
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Sem essas variáveis o app cai no
  **`localStorage`** do navegador (fallback offline/dev). A seleção vive em
  `lib/planner/create-repository.ts` (`createPlannerRepository()` via
  `hasSupabaseEnv()` em `lib/supabase/client.ts`).
- **Setup do Supabase é manual:** criar o projeto, rodar
  `supabase/migrations/0001_init_planner.sql` no SQL Editor e definir as duas
  variáveis `NEXT_PUBLIC_SUPABASE_*` local (`.env.local`) e na Vercel
  (Production + Preview). Runbook em [`../docs/supabase-setup.md`](../docs/supabase-setup.md).
- **Segurança (fase atual):** adicionado **login único fixo** (um só
  usuário/senha) que protege a INTERFACE: cookie de sessão **HttpOnly** assinado
  via **HMAC (Web Crypto)**, hash de senha **scrypt** server-side (só no route
  handler Node) e proteção de rotas por **middleware** (fail-closed sem
  `APP_AUTH_SECRET`). Três variáveis server-side sem `NEXT_PUBLIC_`
  (`APP_AUTH_USERNAME`, `APP_AUTH_PASSWORD_HASH`, `APP_AUTH_SECRET`); runbook em
  [`../docs/auth-setup.md`](../docs/auth-setup.md). **Limitação:** o login
  protege a interface, NÃO os dados. A política RLS `anon`-permissiva mantém os
  dados acessíveis para quem tem URL + chave anon (a `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  vai no bundle do cliente), contornando a tela de login. Trilha de evolução para
  segurança real de dados = **Supabase Auth + RLS por usuário** (`auth.uid()`),
  variante já documentada e comentada na migration.
- **Produção:** branch `main`. **Previews/testes:** branch `develop`.

## Runtime / versão de Node

- **Node no CI:** 22 (ver `.github/workflows/ci.yml`).
- **Node em produção:** _(a confirmar contra o ambiente real)_
- Mantenha CI e produção na mesma linha de Node; registre aqui qualquer
  divergência observada.
- _Contexto a confirmar (lição herdada):_ já houve projeto em que a versão de Node
  do CI divergia da de produção; confirme o alinhamento no seu ambiente (ver
  [`problemas-conhecidos.md`](./problemas-conhecidos.md)).

## Cache de build

- _(Preencher conforme o provedor.)_ Alguns provedores permitem redeploy **sem
  cache de build** para reinstalar dependências do zero; anote aqui quando isso for
  necessário no seu projeto.
