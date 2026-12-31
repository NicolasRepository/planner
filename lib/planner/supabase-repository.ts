// Repositório de persistência do planner sobre o Supabase (Postgres).
//
// Implementa o contrato assíncrono AsyncPlannerRepository. Segue a mesma
// garantia do repositório de localStorage: NUNCA lança para a UI. Em caso de
// erro, loga o erro bruto no console/servidor (para diagnóstico) e cai no
// estado padrão, conforme docs/prevencao-de-erros.md ("não vazar mensagens de
// erro do provedor").
//
// O cliente Supabase é INJETADO pelo construtor para que os testes passem um
// stub em memória e não precisem de rede nem do pacote @supabase/supabase-js.

import type { SupabaseClient } from '@supabase/supabase-js';

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  type AsyncPlannerRepository,
  type PlannerLoadResult,
  createDefaultState,
} from '@/lib/planner/repository';
import type {
  Category,
  PaletteColor,
  PlannerState,
  TimeEntry,
} from '@/lib/planner/types';

/** Nomes das tabelas no Postgres (ver supabase/migrations em FEAT-002). */
const CATEGORIES_TABLE = 'categories';
const TIME_ENTRIES_TABLE = 'time_entries';

// ---------------------------------------------------------------------------
// Shapes das linhas no banco (snake_case) e mapeamento <-> domínio.
// Mantidos como funções puras exportadas para serem testados isoladamente.
// ---------------------------------------------------------------------------

/** Linha da tabela `categories`. */
export interface CategoryRow {
  id: string;
  name: string;
  color: string;
}

/** Linha da tabela `time_entries` (coluna de data chamada `day`). */
export interface TimeEntryRow {
  id: string;
  category_id: string;
  day: string;
  hours: number;
  note: string | null;
}

/** Converte uma linha de `categories` no tipo de domínio Category. */
export function rowToCategory(row: CategoryRow): Category {
  return { id: row.id, name: row.name, color: row.color as PaletteColor };
}

/** Converte uma Category do domínio na linha para `categories`. */
export function categoryToRow(category: Category): CategoryRow {
  return { id: category.id, name: category.name, color: category.color };
}

/** Converte uma linha de `time_entries` no tipo de domínio TimeEntry. */
export function rowToEntry(row: TimeEntryRow): TimeEntry {
  // A coluna `day` é uma chave de dia local 'YYYY-MM-DD'; usada como está, sem
  // reconverter via Date/UTC (evita erro de fuso).
  const entry: TimeEntry = {
    id: row.id,
    categoryId: row.category_id,
    date: row.day,
    hours: row.hours,
  };
  if (row.note !== null && row.note !== undefined) {
    entry.note = row.note;
  }
  return entry;
}

/** Converte um TimeEntry do domínio na linha para `time_entries`. */
export function entryToRow(entry: TimeEntry): TimeEntryRow {
  return {
    id: entry.id,
    category_id: entry.categoryId,
    day: entry.date,
    hours: entry.hours,
    note: entry.note ?? null,
  };
}

/**
 * Implementação de {@link AsyncPlannerRepository} sobre o Supabase.
 *
 * O cliente é injetável para testes; por padrão usa o cliente de navegador
 * criado preguiçosamente a partir das variáveis de ambiente.
 */
export class SupabasePlannerRepository implements AsyncPlannerRepository {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient = getSupabaseBrowserClient()) {
    this.client = client;
  }

  async load(): Promise<PlannerLoadResult> {
    try {
      const [categoriesResult, entriesResult] = await Promise.all([
        this.client.from(CATEGORIES_TABLE).select('id, name, color'),
        this.client
          .from(TIME_ENTRIES_TABLE)
          .select('id, category_id, day, hours, note'),
      ]);

      if (categoriesResult.error) throw categoriesResult.error;
      if (entriesResult.error) throw entriesResult.error;

      const categories = (categoriesResult.data ?? []).map((row) =>
        rowToCategory(row as CategoryRow),
      );
      const entries = (entriesResult.data ?? []).map((row) =>
        rowToEntry(row as TimeEntryRow),
      );

      // Sucesso: o backend pode estar genuinamente vazio (primeira execução),
      // mas foi LIDO com sucesso, então o consumidor pode persistir por cima.
      return { ok: true, state: { categories, entries } };
    } catch (error) {
      // Loga o erro bruto só no servidor/console; a UI nunca recebe a mensagem
      // crua do banco (docs/prevencao-de-erros.md). Diferente do caminho
      // localStorage, aqui NÃO devolvemos o estado padrão como se fosse
      // verdade: `ok: false` impede o PlannerApp de gravar o padrão por cima
      // de dados reais e apagá-los (risco de perda de dados do review v1).
      // O `state` acompanha só para render seguro enquanto a sessão fica
      // efetivamente somente-leitura até um load bem-sucedido.
      console.error('[SupabasePlannerRepository] falha ao carregar estado:', error);
      return { ok: false, state: createDefaultState() };
    }
  }

  async save(state: PlannerState): Promise<void> {
    try {
      const categoryRows = state.categories.map(categoryToRow);
      const entryRows = state.entries.map(entryToRow);

      // Ordem segura: SEMPRE faz os upserts ANTES dos deletes, para que uma
      // falha no meio nunca apague uma linha antes de inserir/atualizar seu
      // substituto (nunca há "wipe antes de escrever"). As quatro chamadas são
      // round-trips independentes (não há transação única: ver findings/notas).
      //
      // 1) Upsert das categorias e lançamentos presentes no estado.
      if (categoryRows.length > 0) {
        const { error } = await this.client
          .from(CATEGORIES_TABLE)
          .upsert(categoryRows);
        if (error) throw error;
      }
      if (entryRows.length > 0) {
        const { error } = await this.client
          .from(TIME_ENTRIES_TABLE)
          .upsert(entryRows);
        if (error) throw error;
      }

      // 2) Só então remove do banco as linhas que não existem mais no estado.
      //    (A FK time_entries.category_id ON DELETE CASCADE cuida dos
      //    lançamentos órfãos quando uma categoria some, mas também apagamos
      //    lançamentos removidos individualmente.) Apaga os lançamentos antes
      //    das categorias para não depender só da cascata.
      await this.deleteMissing(
        TIME_ENTRIES_TABLE,
        entryRows.map((row) => row.id),
      );
      await this.deleteMissing(
        CATEGORIES_TABLE,
        categoryRows.map((row) => row.id),
      );
    } catch (error) {
      // Loga o erro bruto no servidor/console (não vaza para a UI) e RE-LANÇA
      // para que o chamador saiba que a persistência divergiu do estado em
      // memória. O PlannerApp trata essa rejeição no `.catch` do efeito de
      // save (antes o erro era engolido aqui e nada sinalizava a falha).
      console.error('[SupabasePlannerRepository] falha ao salvar estado:', error);
      throw error;
    }
  }

  /**
   * Apaga de `table` todas as linhas cujo id NÃO está em `keepIds`. Quando não
   * há nenhum id a manter, apaga tudo (a tabela foi esvaziada no estado).
   */
  private async deleteMissing(table: string, keepIds: string[]): Promise<void> {
    const query = this.client.from(table).delete();
    const filtered =
      keepIds.length > 0
        ? query.not('id', 'in', `(${keepIds.join(',')})`)
        : query.not('id', 'is', null);
    const { error } = await filtered;
    if (error) throw error;
  }
}
