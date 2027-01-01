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
 * Soma total de horas considerando apenas os lançamentos cujos dias estão
 * dentro de `dayKeys` (a janela renderizada), opcionalmente filtrada por
 * categoria. Lançamentos fora da janela não entram no total.
 */
export function totalHoursInRange(
  entries: TimeEntry[],
  dayKeys: Iterable<string>,
  opts?: AggregateOptions,
): number {
  const allowed = dayKeys instanceof Set ? dayKeys : new Set(dayKeys);
  let total = 0;
  for (const entry of entries) {
    if (!matchesCategory(entry, opts)) continue;
    if (!allowed.has(entry.date)) continue;
    total += entry.hours;
  }
  return total;
}

/**
 * Maior total diário de horas observado apenas dentro de `dayKeys` (a janela
 * renderizada), opcionalmente filtrada por categoria. Serve de referência para
 * a escala de intensidade do heatmap, de modo que lançamentos fora da janela
 * não alteram as cores das células visíveis. Retorna 0 quando não há horas na
 * janela.
 */
export function maxHoursInRange(
  entries: TimeEntry[],
  dayKeys: Iterable<string>,
  opts?: AggregateOptions,
): number {
  const allowed = dayKeys instanceof Set ? dayKeys : new Set(dayKeys);
  const byDay: Record<string, number> = {};
  for (const entry of entries) {
    if (!matchesCategory(entry, opts)) continue;
    if (!allowed.has(entry.date)) continue;
    byDay[entry.date] = (byDay[entry.date] ?? 0) + entry.hours;
  }
  const values = Object.values(byDay);
  return values.length ? Math.max(...values) : 0;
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
 * Retorna o `categoryId` com MAIS horas somadas no dia `dayKey`, ou `null`
 * quando o dia não tem horas lançadas. Reaproveita {@link hoursByCategoryForDay}
 * para somar os lançamentos (inclusive múltiplos lançamentos da mesma categoria)
 * antes de comparar.
 *
 * Critério de desempate (determinístico): quando duas ou mais categorias empatam
 * no maior total, vence a PRIMEIRA na ordem de iteração das chaves do objeto de
 * breakdown (que, para chaves string, segue a ordem de inserção, ou seja, a
 * ordem em que cada categoria aparece pela primeira vez em `entries`). Esse
 * critério mantém o resultado estável e testável.
 */
export function dominantCategoryForDay(
  entries: TimeEntry[],
  dayKey: string,
): string | null {
  const byCategory = hoursByCategoryForDay(entries, dayKey);
  let dominant: string | null = null;
  let maxHours = -Infinity;
  for (const [categoryId, hours] of Object.entries(byCategory)) {
    // Estritamente maior preserva a primeira categoria em caso de empate.
    if (hours > maxHours) {
      maxHours = hours;
      dominant = categoryId;
    }
  }
  return dominant;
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
