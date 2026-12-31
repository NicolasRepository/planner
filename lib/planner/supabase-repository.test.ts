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

function createStubClient(options: StubOptions = {}): {
  client: SupabaseClient;
  upserts: Record<string, unknown[][]>;
  deletes: string[];
} {
  const upserts: Record<string, unknown[][]> = {};
  const deletes: string[] = [];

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
      // .delete() devolve um builder cujo .not() é aguardável.
      return {
        not() {
          deletes.push(table);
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
  it('mapeia as linhas do banco para os tipos de domínio', async () => {
    const { client } = createStubClient({
      categories: [{ id: 'c1', name: 'Estudos', color: 'blue' }],
      entries: [
        { id: 'e1', category_id: 'c1', day: '2024-06-01', hours: 3, note: null },
      ],
    });
    const repo = new SupabasePlannerRepository(client);

    const state = await repo.load();

    expect(state.categories).toEqual([
      { id: 'c1', name: 'Estudos', color: 'blue' },
    ]);
    expect(state.entries).toEqual([
      { id: 'e1', categoryId: 'c1', date: '2024-06-01', hours: 3 },
    ]);
  });

  it('cai no estado padrão (sem lançar) quando o stub devolve erro', async () => {
    const { client } = createStubClient({ selectError: new Error('boom') });
    const repo = new SupabasePlannerRepository(client);

    const state = await repo.load();

    // Nunca lança para a UI: devolve o estado padrão semeado.
    expect(state).toEqual(createDefaultState());
  });
});

describe('SupabasePlannerRepository.save', () => {
  it('faz upsert das categorias e lançamentos presentes no estado', async () => {
    const { client, upserts, deletes } = createStubClient();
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
    // Também limpa linhas removidas (delete em ambas as tabelas).
    expect(deletes).toContain('categories');
    expect(deletes).toContain('time_entries');
  });

  it('não lança para a UI quando o upsert falha', async () => {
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

    await expect(repo.save(state)).resolves.toBeUndefined();
  });
});
