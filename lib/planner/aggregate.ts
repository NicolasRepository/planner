// Funções puras de agregação sobre TimeEntry[].
//
// Todas somam floats cru; o arredondamento para exibição fica na camada de UI.

import type { TimeEntry } from '@/lib/planner/types';

export interface AggregateOptions {
  /** Se informado, considera apenas lançamentos desta categoria. */
  categoryId?: string;
}

/** Nível de intensidade no estilo do gráfico de contribuições do GitHub. */
export type IntensityLevel = 0 | 1 | 2 | 3 | 4;

function matchesCategory(entry: TimeEntry, opts?: AggregateOptions): boolean {
  return !opts?.categoryId || entry.categoryId === opts.categoryId;
}

/**
 * Soma de horas por chave de dia ('YYYY-MM-DD'). Opcionalmente filtra por
 * categoria. Dias sem lançamentos não aparecem no resultado.
 */
export function hoursByDay(
  entries: TimeEntry[],
  opts?: AggregateOptions,
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const entry of entries) {
    if (!matchesCategory(entry, opts)) continue;
    result[entry.date] = (result[entry.date] ?? 0) + entry.hours;
  }
  return result;
}

/**
 * Soma total de horas, opcionalmente filtrada por categoria.
 */
export function totalHours(
  entries: TimeEntry[],
  opts?: AggregateOptions,
): number {
  let total = 0;
  for (const entry of entries) {
    if (!matchesCategory(entry, opts)) continue;
    total += entry.hours;
  }
  return total;
}

/**
 * Soma de horas por categoria num dia específico.
 * Categorias sem lançamentos no dia não aparecem no resultado.
 */
export function hoursByCategoryForDay(
  entries: TimeEntry[],
  dayKey: string,
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const entry of entries) {
    if (entry.date !== dayKey) continue;
    result[entry.categoryId] = (result[entry.categoryId] ?? 0) + entry.hours;
  }
  return result;
}

/**
 * Mapeia as horas de um dia para um nível de intensidade de 0 a 4 (estilo
 * GitHub), usando `max` (o maior total diário observado) como referência.
 *
 * - Retorna 0 quando `hours <= 0`.
 * - Se `max <= 0`, retorna 0 (guarda contra divisão por zero / dados vazios).
 * - Caso contrário, distribui em quartis de `max`: (0, 25%] -> 1,
 *   (25%, 50%] -> 2, (50%, 75%] -> 3, (75%, 100%+] -> 4.
 */
export function intensityLevel(hours: number, max: number): IntensityLevel {
  if (hours <= 0) return 0;
  if (max <= 0) return 0;

  const ratio = hours / max;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}
