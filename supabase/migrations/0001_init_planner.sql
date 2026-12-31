-- Migration 0001 — schema inicial do planner (Supabase / Postgres).
--
-- COMO APLICAR (manual): cole este arquivo INTEIRO no SQL Editor do Supabase e
-- rode. Confirme que realmente rodou/salvou (recarregue e confira as tabelas em
-- Table Editor) — conteúdo colado em painel externo pode falhar em silêncio
-- (ver docs/prevencao-de-erros.md, "Outras armadilhas operacionais"). O runbook
-- passo a passo está em docs/supabase-setup.md.
--
-- CONTRATO DE COLUNAS (deve bater EXATAMENTE com os mapeadores em
-- lib/planner/supabase-repository.ts e com os tipos de domínio em
-- lib/planner/types.ts):
--   categories(id, name, color)
--   time_entries(id, category_id, day, hours, note)
-- Observação: o domínio TimeEntry.date mapeia para a coluna `day` (DATE), NÃO
-- para uma coluna chamada `date`.
--
-- Ids: o app gera os ids no cliente (lib/planner/id.ts via crypto.randomUUID()).
-- Usamos uuid com DEFAULT gen_random_uuid() apenas como rede de segurança; na
-- prática o id vem no upsert feito pelo repositório.

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table if not exists categories (
  id    uuid primary key default gen_random_uuid(),
  name  text not null,
  -- As chaves de cor devem bater com COLOR_KEYS em lib/planner/types.ts.
  color text not null check (color in ('blue', 'green', 'orange', 'purple', 'red', 'teal'))
);

create table if not exists time_entries (
  id          uuid primary key default gen_random_uuid(),
  -- ON DELETE CASCADE espelha a remoção em cascata de removeCategory no domínio
  -- (lib/planner/repository.ts): apagar uma categoria apaga seus lançamentos.
  -- A estratégia de delete do save() em SupabasePlannerRepository também depende
  -- desta cascata.
  category_id uuid not null references categories (id) on delete cascade,
  -- `day` é a chave de dia local 'YYYY-MM-DD' (nunca timestamp UTC).
  day         date not null,
  hours       numeric not null check (hours >= 0),
  note        text
);

-- Índices para as consultas de agregação (heatmap por dia; filtro por categoria).
create index if not exists time_entries_category_id_idx on time_entries (category_id);
create index if not exists time_entries_day_idx on time_entries (day);

-- ---------------------------------------------------------------------------
-- Row Level Security (RLS)
-- ---------------------------------------------------------------------------
--
-- Em Postgres gerenciado por BaaS, os papéis `anon`/`authenticated` já recebem
-- GRANTs amplos por padrão. Quem de fato RESTRINGE o acesso é o RLS, não o GRANT
-- (ver docs/prevencao-de-erros.md, seção Backend/Dados). Por isso habilitamos
-- RLS em TODA tabela exposta ao cliente e escrevemos políticas EXPLÍCITAS por
-- operação (select/insert/update/delete) — nunca confiando só no GRANT.

alter table categories  enable row level security;
alter table time_entries enable row level security;

-- IMPLICAÇÃO DE SEGURANÇA (LEIA):
-- Esta fase é SINGLE-USER, client-side, usa a chave ANON (NEXT_PUBLIC_*) e NÃO
-- tem autenticação. As políticas abaixo liberam todas as operações para o papel
-- `anon`. Na prática isso torna os dados EFETIVAMENTE PÚBLICOS: qualquer pessoa
-- de posse da URL do projeto + a chave anon pode ler e escrever nestas tabelas.
-- Isso é aceitável só porque o conteúdo é pessoal e não sensível neste estágio.
-- Quando houver login (Supabase Auth), ADOTE a variante por usuário comentada
-- mais abaixo e REMOVA estas políticas permissivas.

-- categories — políticas permissivas por operação (anon).
create policy categories_anon_select on categories for select to anon using (true);
create policy categories_anon_insert on categories for insert to anon with check (true);
create policy categories_anon_update on categories for update to anon using (true) with check (true);
create policy categories_anon_delete on categories for delete to anon using (true);

-- time_entries — políticas permissivas por operação (anon).
create policy time_entries_anon_select on time_entries for select to anon using (true);
create policy time_entries_anon_insert on time_entries for insert to anon with check (true);
create policy time_entries_anon_update on time_entries for update to anon using (true) with check (true);
create policy time_entries_anon_delete on time_entries for delete to anon using (true);

-- ---------------------------------------------------------------------------
-- VARIANTE POR USUÁRIO (evolução futura — NÃO rodar agora)
-- ---------------------------------------------------------------------------
--
-- Quando o app ganhar autenticação (Supabase Auth), migre para isolamento por
-- usuário. Passos: (1) remova as políticas `*_anon_*` acima; (2) adicione a
-- coluna user_id em cada tabela; (3) crie as políticas por usuário com
-- auth.uid(). Assim cada pessoa só enxerga/edita as próprias linhas, e os dados
-- deixam de ser públicos. NÃO há fluxo de login implementado nesta fase.
--
-- -- 1) remover as políticas permissivas (exemplo para categories):
-- -- drop policy categories_anon_select on categories;
-- -- drop policy categories_anon_insert on categories;
-- -- drop policy categories_anon_update on categories;
-- -- drop policy categories_anon_delete on categories;
-- -- (repetir o drop das 4 políticas de time_entries)
--
-- -- 2) coluna de dono (default = usuário autenticado da sessão):
-- -- alter table categories   add column user_id uuid not null default auth.uid() references auth.users (id) on delete cascade;
-- -- alter table time_entries add column user_id uuid not null default auth.uid() references auth.users (id) on delete cascade;
-- -- create index if not exists categories_user_id_idx   on categories (user_id);
-- -- create index if not exists time_entries_user_id_idx on time_entries (user_id);
--
-- -- 3) políticas por usuário (papel `authenticated`), por operação:
-- -- create policy categories_user_select on categories   for select to authenticated using (auth.uid() = user_id);
-- -- create policy categories_user_insert on categories   for insert to authenticated with check (auth.uid() = user_id);
-- -- create policy categories_user_update on categories   for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- -- create policy categories_user_delete on categories   for delete to authenticated using (auth.uid() = user_id);
-- -- create policy time_entries_user_select on time_entries for select to authenticated using (auth.uid() = user_id);
-- -- create policy time_entries_user_insert on time_entries for insert to authenticated with check (auth.uid() = user_id);
-- -- create policy time_entries_user_update on time_entries for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- -- create policy time_entries_user_delete on time_entries for delete to authenticated using (auth.uid() = user_id);
