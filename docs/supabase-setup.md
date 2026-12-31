# Setup do Supabase (persistência opcional)

Este guia é um **runbook manual**: são passos que **você** executa (o agente não
tem acesso ao painel do Supabase nem ao da Vercel e não pode criar o projeto,
rodar a migration ou configurar variáveis por você). Ao final, o app passa a
persistir no Supabase (Postgres) em vez do `localStorage`.

## Antes de começar: como o backend é escolhido

O app decide o backend **em tempo de execução** pela presença das variáveis de
ambiente:

- **Com** `NEXT_PUBLIC_SUPABASE_URL` **e** `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  definidas → usa o **Supabase**.
- **Sem** (uma delas ausente/vazia) → usa o **`localStorage`** do navegador
  (modo offline/dev, padrão).

Ou seja: se você não configurar nada, o app continua funcionando localmente com
`localStorage`. A seleção está no código em `lib/planner/create-repository.ts`
(fábrica `createPlannerRepository()`), que consulta `hasSupabaseEnv()` em
`lib/supabase/client.ts`.

## Passo a passo

### 1. Criar o projeto no Supabase

1. Acesse [supabase.com](https://supabase.com) e crie um projeto (plano free
   serve).
2. Abra **Project Settings → API** e anote dois valores:
   - **Project URL** → irá para `NEXT_PUBLIC_SUPABASE_URL`.
   - **anon public** (chave pública anônima) → irá para
     `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

> A chave **anon public** é um valor destinado ao cliente (vai para o navegador),
> mas mesmo assim **não comite** o valor real no repositório. Use variáveis de
> ambiente. Nunca use a chave `service_role` no frontend.

### 2. Rodar a migration (criar as tabelas + RLS)

1. No painel do Supabase, abra **SQL Editor**.
2. Abra o arquivo [`../supabase/migrations/0001_init_planner.sql`](../supabase/migrations/0001_init_planner.sql)
   deste repositório e **copie o conteúdo inteiro**.
3. Cole no SQL Editor e clique em **Run**.
4. **Confirme que realmente rodou.** Conteúdo colado em painel externo pode
   **falhar em silêncio** (ver [`prevencao-de-erros.md`](./prevencao-de-erros.md),
   "Outras armadilhas operacionais"). Verifique em **Table Editor** que existem
   as tabelas `categories` e `time_entries`, e em **Authentication → Policies**
   (ou na própria tabela) que o **RLS está habilitado** e as políticas
   `*_anon_*` foram criadas.

A migration cria:

- `categories (id, name, color)` — `color` restrito às cores da paleta
  (`blue`, `green`, `orange`, `purple`, `red`, `teal`).
- `time_entries (id, category_id, day, hours, note)` — `category_id` referencia
  `categories(id)` com **ON DELETE CASCADE** (apagar uma categoria apaga seus
  lançamentos), `day` é a data local `YYYY-MM-DD`, com índices em `category_id` e
  `day`.
- **RLS habilitado** nas duas tabelas, com políticas explícitas por operação.

### 3. Configurar o ambiente local (`.env.local`)

1. Na raiz do projeto, copie o exemplo:
   ```bash
   cp .env.example .env.local
   ```
2. Preencha os dois valores obtidos no passo 1:
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```
3. O arquivo `.env.local` **não** é versionado (o `.gitignore` já ignora
   `.env` e `.env*.local`). **Não comite credenciais reais.**
4. Reinicie o `npm run dev` para o Next recarregar as variáveis.

### 4. Configurar o ambiente na Vercel

1. No dashboard da Vercel, abra o projeto → **Settings → Environment Variables**.
2. Adicione as **mesmas** duas variáveis, marcando os ambientes **Production** e
   **Preview**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Faça um **redeploy** para que o build passe a enxergar as variáveis (variáveis
   novas não entram em deploys já existentes).

### 5. Verificar o comportamento

- Com as variáveis **presentes** (local e/ou Vercel), o app lê/escreve no
  Supabase. Crie uma categoria e um lançamento e confirme as linhas em **Table
  Editor**.
- Com as variáveis **ausentes**, o app volta ao `localStorage` automaticamente —
  útil para desenvolver offline.

## Implicação de segurança (importante)

Nesta fase **não há autenticação**. As políticas RLS da migration liberam todas
as operações para o papel **`anon`**, então os dados são **efetivamente
públicos**: qualquer pessoa de posse da **URL do projeto + a chave anon** pode
ler e escrever nas tabelas. Isso é aceitável apenas porque o conteúdo é pessoal e
não sensível neste estágio.

Quando quiser isolar dados por usuário, adote a **variante por usuário** já
documentada (e comentada) no fim de
[`../supabase/migrations/0001_init_planner.sql`](../supabase/migrations/0001_init_planner.sql):
ela adiciona uma coluna `user_id uuid default auth.uid()` e troca as políticas
`anon` por políticas `using (auth.uid() = user_id)`, exigindo Supabase Auth.
Essa é a trilha de evolução; o fluxo de login em si não faz parte desta fase.
