import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';

import {
  SupabasePlannerRepository,
  categoryToRow,
  entryToRow,
  rowToCategory,
  rowToEntry,
  type CategoryRow,
  type TimeEntryRow,
} from '@/lib/planner/supabase-repository';
import { createDefaultState } from '@/lib/planner/repository';
import type { Category, PlannerState, TimeEntry } from '@/lib/planner/types';

// ---------------------------------------------------------------------------
// Helpers de mapeamento (funções puras) — round-trip domínio <-> linha.
// ---------------------------------------------------------------------------

describe('mapeamento linha <-> domínio', () => {
  it('rowToCategory / categoryToRow faz round-trip da categoria', () => {
    const category: Category = { id: 'c1', name: 'Estudos', color: 'blue' };
    expect(rowToCategory(categoryToRow(category))).toEqual(category);
  });

  it('rowToEntry / entryToRow mapeia snake_case category_id <-> categoryId', () => {
    const entry: TimeEntry = {
      id: 'e1',
      categoryId: 'c1',
      date: '2024-06-01',
      hours: 2.5,
    };
    const row = entryToRow(entry);
    expect(row.category_id).toBe('c1');
    expect(row.day).toBe('2024-06-01');
    expect(row.note).toBeNull();
    expect(rowToEntry(row)).toEqual(entry);
  });

  it('rowToEntry / entryToRow preserva a nota opcional quando presente', () => {
    const entry: TimeEntry = {
      id: 'e2',
      categoryId: 'c1',
      date: '2024-06-02',
      hours: 1,
      note: 'revisão',
    };
    const row = entryToRow(entry);
    expect(row.note).toBe('revisão');
    expect(rowToEntry(row)).toEqual(entry);
  });

  it('rowToEntry omite a nota quando a coluna é nula', () => {
    const row: TimeEntryRow = {
      id: 'e3',
      category_id: 'c1',
      day: '2024-06-03',
      hours: 4,
      note: null,
    };
    const entry = rowToEntry(row);
    expect('note' in entry).toBe(false);
  });

  it('usa a chave de dia como está, sem reconverter por Date/UTC', () => {
    const row: TimeEntryRow = {
      id: 'e4',
      category_id: 'c1',
      day: '2024-01-01',
      hours: 1,
      note: null,
    };
    expect(rowToEntry(row).date).toBe('2024-01-01');
  });
});

// ---------------------------------------------------------------------------
// Stub em memória do SupabaseClient. Hand-written: expõe só o que o repositório
// usa — .from(table).select() / .upsert() / .delete().not(). Sem rede nem
// @supabase/supabase-js real.
// ---------------------------------------------------------------------------

interface StubResult {
  data: unknown[] | null;
  error: unknown;
}

/** Cria um resultado "thenable" (await resolve para { data, error }). */
function thenable(result: StubResult) {
  return {
    then(resolve: (value: StubResult) => unknown) {
      return Promise.resolve(result).then(resolve);
    },
  };
}

interface StubOptions {
  categories?: CategoryRow[];
  entries?: TimeEntryRow[];
  selectError?: unknown;
}

/**
 * Chamada capturada de `.delete().not(column, operator, value)` em uma tabela.
 * Captura os ARGUMENTOS do filtro (não só "houve um delete") para que o teste
 * possa afirmar exatamente o que seria apagado — incluindo a lista `in (...)`
 * e o ramo "apaga tudo" (keepIds vazio -> `.not('id','is',null)`).
 */
interface DeleteCall {
  table: string;
  column: unknown;
  operator: unknown;
  value: unknown;
}

function createStubClient(options: StubOptions = {}): {
  client: SupabaseClient;
  upserts: Record<string, unknown[][]>;
  deletes: DeleteCall[];
} {
  const upserts: Record<string, unknown[][]> = {};
  const deletes: DeleteCall[] = [];

  const from = (table: string) => ({
    select() {
      if (options.selectError) {
        return thenable({ data: null, error: options.selectError });
      }
      const data =
        table === 'categories'
          ? (options.categories ?? [])
          : (options.entries ?? []);
      return thenable({ data, error: null });
    },
    upsert(rows: unknown[]) {
      (upserts[table] ??= []).push(rows);
      return thenable({ data: null, error: null });
    },
    delete() {
      // .delete() devolve um builder cujo .not(column, operator, value) é
      // aguardável. CAPTURAMOS os três argumentos do filtro para que o teste
      // verifique o filtro real (regressão na string `in (...)` ou no ramo
      // "apaga tudo" passaria a falhar).
      return {
        not(column: unknown, operator: unknown, value: unknown) {
          deletes.push({ table, column, operator, value });
          return thenable({ data: null, error: null });
        },
      };
    },
  });

  return {
    client: { from } as unknown as SupabaseClient,
    upserts,
    deletes,
  };
}

describe('SupabasePlannerRepository.load', () => {
  it('mapeia as linhas do banco para os tipos de domínio e sinaliza sucesso', async () => {
    const { client } = createStubClient({
      categories: [{ id: 'c1', name: 'Estudos', color: 'blue' }],
      entries: [
        { id: 'e1', category_id: 'c1', day: '2024-06-01', hours: 3, note: null },
      ],
    });
    const repo = new SupabasePlannerRepository(client);

    const result = await repo.load();

    expect(result.ok).toBe(true);
    expect(result.state.categories).toEqual([
      { id: 'c1', name: 'Estudos', color: 'blue' },
    ]);
    expect(result.state.entries).toEqual([
      { id: 'e1', categoryId: 'c1', date: '2024-06-01', hours: 3 },
    ]);
  });

  it('sinaliza SUCESSO com estado vazio quando o backend está genuinamente vazio', async () => {
    // Backend vazio (primeira execução) é LIDO com sucesso: ok=true e estado
    // vazio, diferente de uma falha. O consumidor pode persistir por cima.
    const { client } = createStubClient({ categories: [], entries: [] });
    const repo = new SupabasePlannerRepository(client);

    const result = await repo.load();

    expect(result.ok).toBe(true);
    expect(result.state).toEqual({ categories: [], entries: [] });
  });

  it('sinaliza FALHA (ok: false) sem lançar quando o stub devolve erro', async () => {
    const { client } = createStubClient({ selectError: new Error('boom') });
    const repo = new SupabasePlannerRepository(client);

    const result = await repo.load();

    // Nunca lança para a UI, MAS marca ok=false para que o consumidor não
    // grave este estado por cima dos dados reais (evita perda de dados).
    expect(result.ok).toBe(false);
    // O estado acompanha só para render seguro: é o padrão semeado. Como
    // createDefaultState() gera UUIDs ALEATÓRIOS para as categorias a cada
    // chamada, comparamos a FORMA do estado em vez dos ids: sem lançamentos e
    // as categorias padrão comparadas só por name/color (os ids nunca
    // coincidiriam entre duas chamadas).
    const padrao = createDefaultState();
    const semId = (cats: typeof padrao.categories) =>
      cats.map((c) => ({ name: c.name, color: c.color }));
    expect(result.state.entries).toEqual([]);
    expect(result.state.categories).toHaveLength(padrao.categories.length);
    expect(semId(result.state.categories)).toEqual(semId(padrao.categories));
  });
});

describe('SupabasePlannerRepository.save', () => {
  it('faz upsert das categorias e lançamentos presentes no estado', async () => {
    const { client, upserts } = createStubClient();
    const repo = new SupabasePlannerRepository(client);

    const state: PlannerState = {
      categories: [{ id: 'c1', name: 'Estudos', color: 'blue' }],
      entries: [{ id: 'e1', categoryId: 'c1', date: '2024-06-01', hours: 2 }],
    };

    await repo.save(state);

    expect(upserts.categories?.[0]).toEqual([
      { id: 'c1', name: 'Estudos', color: 'blue' },
    ]);
    expect(upserts.time_entries?.[0]).toEqual([
      { id: 'e1', category_id: 'c1', day: '2024-06-01', hours: 2, note: null },
    ]);
  });

  it('apaga em cada tabela só as linhas FORA do estado (filtro in (...))', async () => {
    const { client, deletes } = createStubClient();
    const repo = new SupabasePlannerRepository(client);

    const state: PlannerState = {
      categories: [
        { id: 'c1', name: 'Estudos', color: 'blue' },
        { id: 'c2', name: 'Projeto', color: 'green' },
      ],
      entries: [{ id: 'e1', categoryId: 'c1', date: '2024-06-01', hours: 2 }],
    };

    await repo.save(state);

    // O delete de time_entries mantém só e1.
    const entriesDelete = deletes.find((d) => d.table === 'time_entries');
    expect(entriesDelete).toEqual({
      table: 'time_entries',
      column: 'id',
      operator: 'in',
      value: '(e1)',
    });

    // O delete de categories mantém c1 e c2 (ordem preservada da lista).
    const categoriesDelete = deletes.find((d) => d.table === 'categories');
    expect(categoriesDelete).toEqual({
      table: 'categories',
      column: 'id',
      operator: 'in',
      value: '(c1,c2)',
    });
  });

  it('usa o ramo "apaga tudo" (.not id is null) quando o estado esvazia uma tabela', async () => {
    const { client, deletes } = createStubClient();
    const repo = new SupabasePlannerRepository(client);

    // Estado totalmente vazio: nenhum id a manter em nenhuma das tabelas.
    const state: PlannerState = { categories: [], entries: [] };

    await repo.save(state);

    // Com keepIds vazio, o filtro vira `.not('id','is',null)` (apaga tudo).
    expect(deletes).toEqual([
      { table: 'time_entries', column: 'id', operator: 'is', value: null },
      { table: 'categories', column: 'id', operator: 'is', value: null },
    ]);
  });

  it('propaga a falha (rejeita) quando o upsert erra, para o consumidor sinalizar', async () => {
    // Stub que erra no upsert.
    const client = {
      from: () => ({
        upsert: () => ({
          then: (resolve: (v: StubResult) => unknown) =>
            Promise.resolve({ data: null, error: new Error('falha') }).then(
              resolve,
            ),
        }),
      }),
    } as unknown as SupabaseClient;
    const repo = new SupabasePlannerRepository(client);

    const state: PlannerState = {
      categories: [{ id: 'c1', name: 'Estudos', color: 'blue' }],
      entries: [],
    };

    // save() re-lança após logar: o PlannerApp captura no .catch e sinaliza.
    await expect(repo.save(state)).rejects.toThrow('falha');
  });
});
