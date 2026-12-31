import { describe, it, expect, beforeEach } from 'vitest';
import {
  STORAGE_KEY,
  LocalStoragePlannerRepository,
  createDefaultState,
  addCategory,
  renameCategory,
  removeCategory,
  upsertEntry,
  removeEntry,
} from '@/lib/planner/repository';
import type { PlannerState, TimeEntry } from '@/lib/planner/types';

describe('createDefaultState', () => {
  it('semeia categorias iniciais e nenhum lançamento', () => {
    const state = createDefaultState();
    expect(state.categories).toHaveLength(2);
    expect(state.categories.map((c) => c.name)).toEqual([
      'Estudos',
      'Projeto pessoal',
    ]);
    expect(state.categories[0].color).toBe('blue');
    expect(state.categories[1].color).toBe('green');
    expect(state.entries).toEqual([]);
  });

  it('gera ids distintos para as categorias semeadas', () => {
    const state = createDefaultState();
    expect(state.categories[0].id).not.toBe(state.categories[1].id);
  });
});

describe('addCategory', () => {
  it('adiciona uma categoria sem mutar o estado original', () => {
    const state: PlannerState = { categories: [], entries: [] };
    const next = addCategory(state, 'Leitura', 'orange');
    expect(next.categories).toHaveLength(1);
    expect(next.categories[0]).toMatchObject({ name: 'Leitura', color: 'orange' });
    expect(next.categories[0].id).toBeTruthy();
    expect(state.categories).toHaveLength(0); // imutável
  });
});

describe('renameCategory', () => {
  it('renomeia a categoria alvo e preserva as demais', () => {
    const base = addCategory(
      addCategory({ categories: [], entries: [] }, 'A', 'blue'),
      'B',
      'green',
    );
    const targetId = base.categories[0].id;
    const next = renameCategory(base, targetId, 'A2');
    expect(next.categories[0].name).toBe('A2');
    expect(next.categories[1].name).toBe('B');
  });

  it('não altera nada quando o id não existe', () => {
    const base = addCategory({ categories: [], entries: [] }, 'A', 'blue');
    const next = renameCategory(base, 'inexistente', 'X');
    expect(next.categories[0].name).toBe('A');
  });
});

describe('removeCategory', () => {
  it('remove a categoria e, em cascata, os lançamentos dela', () => {
    let state = addCategory({ categories: [], entries: [] }, 'Estudos', 'blue');
    const estudosId = state.categories[0].id;
    state = addCategory(state, 'Projeto', 'green');
    const projetoId = state.categories[1].id;

    state = upsertEntry(state, {
      categoryId: estudosId,
      date: '2024-06-01',
      hours: 2,
    });
    state = upsertEntry(state, {
      categoryId: projetoId,
      date: '2024-06-01',
      hours: 1,
    });

    const next = removeCategory(state, estudosId);
    expect(next.categories.map((c) => c.id)).toEqual([projetoId]);
    expect(next.entries).toHaveLength(1);
    expect(next.entries[0].categoryId).toBe(projetoId);
  });
});

describe('upsertEntry', () => {
  it('adiciona um novo lançamento gerando id quando não há id', () => {
    const state: PlannerState = { categories: [], entries: [] };
    const next = upsertEntry(state, {
      categoryId: 'estudos',
      date: '2024-06-01',
      hours: 3,
    });
    expect(next.entries).toHaveLength(1);
    expect(next.entries[0].id).toBeTruthy();
    expect(state.entries).toHaveLength(0); // imutável
  });

  it('substitui um lançamento existente pelo id', () => {
    const existing: TimeEntry = {
      id: 'e1',
      categoryId: 'estudos',
      date: '2024-06-01',
      hours: 3,
    };
    const state: PlannerState = { categories: [], entries: [existing] };
    const next = upsertEntry(state, { ...existing, hours: 5 });
    expect(next.entries).toHaveLength(1);
    expect(next.entries[0].hours).toBe(5);
  });

  it('adiciona quando o id informado ainda não existe', () => {
    const state: PlannerState = { categories: [], entries: [] };
    const next = upsertEntry(state, {
      id: 'novo',
      categoryId: 'estudos',
      date: '2024-06-01',
      hours: 2,
    });
    expect(next.entries).toHaveLength(1);
    expect(next.entries[0].id).toBe('novo');
  });
});

describe('removeEntry', () => {
  it('remove o lançamento pelo id', () => {
    const state: PlannerState = {
      categories: [],
      entries: [
        { id: 'e1', categoryId: 'c', date: '2024-06-01', hours: 1 },
        { id: 'e2', categoryId: 'c', date: '2024-06-02', hours: 2 },
      ],
    };
    const next = removeEntry(state, 'e1');
    expect(next.entries.map((e) => e.id)).toEqual(['e2']);
  });
});

describe('LocalStoragePlannerRepository', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('retorna o estado padrão quando não há nada salvo', () => {
    const repo = new LocalStoragePlannerRepository();
    const state = repo.load();
    expect(state.categories).toHaveLength(2);
    expect(state.entries).toEqual([]);
  });

  it('faz round-trip de save/load', () => {
    const repo = new LocalStoragePlannerRepository();
    const toSave: PlannerState = {
      categories: [{ id: 'c1', name: 'Estudos', color: 'blue' }],
      entries: [{ id: 'e1', categoryId: 'c1', date: '2024-06-01', hours: 2 }],
    };
    repo.save(toSave);
    const loaded = repo.load();
    expect(loaded).toEqual(toSave);
  });

  it('retorna o estado padrão quando o JSON armazenado está corrompido', () => {
    window.localStorage.setItem(STORAGE_KEY, '{ isso não é json válido');
    const repo = new LocalStoragePlannerRepository();
    const state = repo.load();
    expect(state.categories).toHaveLength(2);
    expect(state.entries).toEqual([]);
  });

  it('retorna o estado padrão quando o shape é inválido', () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ foo: 'bar' }));
    const repo = new LocalStoragePlannerRepository();
    const state = repo.load();
    expect(state.categories).toHaveLength(2);
    expect(state.entries).toEqual([]);
  });
});
