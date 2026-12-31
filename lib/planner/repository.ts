// Camada de persistência do planner.
//
// A persistência é client-side (localStorage) por trás de uma interface, para
// que um backend real possa substituí-la depois sem tocar na UI. Leituras e
// escritas nunca lançam: fora do navegador (SSR) ou com dados corrompidos, o
// repositório devolve um estado padrão semeado.

import { newId } from '@/lib/planner/id';
import type {
  Category,
  PaletteColor,
  PlannerState,
  TimeEntry,
} from '@/lib/planner/types';

/** Chave única usada no localStorage. */
export const STORAGE_KEY = 'planner:v1';

/** Contrato de persistência do planner (síncrono). */
export interface PlannerRepository {
  load(): PlannerState;
  save(state: PlannerState): void;
}

/**
 * Resultado de um `load()` assíncrono.
 *
 * Distingue um carregamento BEM-SUCEDIDO de uma FALHA, sem nunca lançar para a
 * UI. Isso é crítico para backends duráveis/compartilhados (ex.: Supabase):
 * um `load()` que falhou NÃO pode ser confundido com "o backend está vazio",
 * porque o consumidor (PlannerApp) persistiria o estado padrão por cima dos
 * dados reais e os apagaria (fail-open destrutivo). Com o campo `ok` o
 * consumidor sabe quando é seguro habilitar a persistência.
 *
 * Em ambos os casos `state` é um PlannerState exibível: em caso de falha é um
 * estado seguro (padrão semeado) só para a renderização, mas `ok: false`
 * sinaliza que ele NÃO deve ser gravado de volta no backend.
 */
export type PlannerLoadResult =
  | { ok: true; state: PlannerState }
  | { ok: false; state: PlannerState };

/**
 * Contrato de persistência assíncrono.
 *
 * Backends reais (ex.: Supabase) são inerentemente assíncronos. Este contrato
 * é o que a UI passa a consumir (ver PlannerApp e o factory em
 * create-repository.ts); o localStorage síncrono é adaptado a ele por
 * {@link AsyncLocalStoragePlannerRepository}.
 *
 * `load()` devolve um {@link PlannerLoadResult} (nunca lança) para que o
 * consumidor diferencie sucesso de falha e só habilite a gravação após um
 * carregamento bem-sucedido.
 */
export interface AsyncPlannerRepository {
  load(): Promise<PlannerLoadResult>;
  save(state: PlannerState): Promise<void>;
}

/**
 * Estado padrão semeado com algumas categorias iniciais, para que a primeira
 * execução não comece vazia.
 */
export function createDefaultState(): PlannerState {
  const categories: Category[] = [
    { id: newId(), name: 'Estudos', color: 'blue' },
    { id: newId(), name: 'Projeto pessoal', color: 'green' },
  ];
  return { categories, entries: [] };
}

/** Checa, de forma segura, se há um localStorage utilizável no ambiente. */
function getLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage ?? null;
  } catch {
    // Acesso a window.localStorage pode lançar (ex.: cookies bloqueados).
    return null;
  }
}

/** Valida o shape mínimo de um PlannerState desserializado. */
function isPlannerState(value: unknown): value is PlannerState {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<PlannerState>;
  return Array.isArray(candidate.categories) && Array.isArray(candidate.entries);
}

/** Implementação de {@link PlannerRepository} sobre localStorage. */
export class LocalStoragePlannerRepository implements PlannerRepository {
  private readonly key: string;

  constructor(key: string = STORAGE_KEY) {
    this.key = key;
  }

  load(): PlannerState {
    const storage = getLocalStorage();
    if (!storage) return createDefaultState();

    try {
      const raw = storage.getItem(this.key);
      if (!raw) return createDefaultState();
      const parsed: unknown = JSON.parse(raw);
      if (!isPlannerState(parsed)) return createDefaultState();
      return parsed;
    } catch {
      // JSON malformado ou falha de leitura: cai no estado padrão.
      return createDefaultState();
    }
  }

  save(state: PlannerState): void {
    const storage = getLocalStorage();
    if (!storage) return;
    try {
      storage.setItem(this.key, JSON.stringify(state));
    } catch {
      // Cota excedida / modo privado: no-op silencioso.
    }
  }
}

/**
 * Adaptador fino que faz o localStorage (síncrono) satisfazer o contrato
 * {@link AsyncPlannerRepository}. Envolve uma
 * {@link LocalStoragePlannerRepository} e devolve promessas já resolvidas, para
 * que a UI possa falar sempre com o contrato assíncrono independentemente do
 * backend escolhido.
 */
export class AsyncLocalStoragePlannerRepository
  implements AsyncPlannerRepository
{
  private readonly inner: LocalStoragePlannerRepository;

  constructor(inner: LocalStoragePlannerRepository = new LocalStoragePlannerRepository()) {
    this.inner = inner;
  }

  load(): Promise<PlannerLoadResult> {
    // O repositório síncrono já nunca lança (devolve o padrão em SSR/dados
    // corrompidos), então o load por localStorage é sempre tratado como
    // sucesso: o blast radius é o navegador local, não um backend compartilhado.
    return Promise.resolve({ ok: true, state: this.inner.load() });
  }

  save(state: PlannerState): Promise<void> {
    this.inner.save(state);
    return Promise.resolve();
  }
}

// ---------------------------------------------------------------------------
// Helpers puros de mutação imutável do estado (usados pela UI).
// Nenhum deles muta o estado recebido; sempre retornam um novo PlannerState.
// ---------------------------------------------------------------------------

/** Adiciona uma nova categoria com id gerado. */
export function addCategory(
  state: PlannerState,
  name: string,
  color: PaletteColor,
): PlannerState {
  const category: Category = { id: newId(), name, color };
  return { ...state, categories: [...state.categories, category] };
}

/** Renomeia uma categoria por id. Se não existir, retorna o estado inalterado. */
export function renameCategory(
  state: PlannerState,
  id: string,
  name: string,
): PlannerState {
  return {
    ...state,
    categories: state.categories.map((category) =>
      category.id === id ? { ...category, name } : category,
    ),
  };
}

/**
 * Remove uma categoria por id e, em cascata, todos os lançamentos dela.
 */
export function removeCategory(state: PlannerState, id: string): PlannerState {
  return {
    categories: state.categories.filter((category) => category.id !== id),
    entries: state.entries.filter((entry) => entry.categoryId !== id),
  };
}

/**
 * Insere ou substitui um lançamento.
 *
 * - Se `entry` já tiver `id` e ele existir, substitui aquele lançamento.
 * - Caso contrário, gera um `id` e adiciona o novo lançamento.
 */
export function upsertEntry(
  state: PlannerState,
  entry: TimeEntry | Omit<TimeEntry, 'id'>,
): PlannerState {
  const hasId = 'id' in entry && typeof entry.id === 'string' && entry.id !== '';
  if (hasId) {
    const typed = entry as TimeEntry;
    const exists = state.entries.some((e) => e.id === typed.id);
    if (exists) {
      return {
        ...state,
        entries: state.entries.map((e) => (e.id === typed.id ? typed : e)),
      };
    }
    return { ...state, entries: [...state.entries, typed] };
  }

  const created: TimeEntry = { ...(entry as Omit<TimeEntry, 'id'>), id: newId() };
  return { ...state, entries: [...state.entries, created] };
}

/** Remove um lançamento por id. Se não existir, retorna o estado inalterado. */
export function removeEntry(state: PlannerState, id: string): PlannerState {
  return {
    ...state,
    entries: state.entries.filter((entry) => entry.id !== id),
  };
}
