import * as React from 'react';

import {
  hoursByCategoryForDay,
  hoursByDay,
  intensityLevel,
} from '@/lib/planner/aggregate';
import { buildHeatmapWeeks, parseDayKey, toDayKey } from '@/lib/planner/date';
import { intensityClass } from '@/lib/planner/palette';
import type { Category, PaletteColor, TimeEntry } from '@/lib/planner/types';
import { cn } from '@/lib/utils';

export interface HeatmapProps {
  /** Lançamentos a exibir (já na visão desejada; o filtro aplica-se via categoryId). */
  entries: TimeEntry[];
  /** Todas as categorias, usadas para o detalhamento no tooltip quando sem filtro. */
  categories: Category[];
  /** Chave de dia 'YYYY-MM-DD' da última coluna. Padrão: hoje. */
  endKey?: string;
  /** Número de colunas-semana a renderizar. Padrão: 53 (um ano). */
  weeks?: number;
  /** Categoria selecionada; quando informada, o heatmap usa a cor dela. */
  categoryId?: string | null;
}

const MESES_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

// Rótulos dos dias da semana (domingo..sábado); mostramos Seg/Qua/Sex.
const WEEKDAY_LABELS = ['', 'Seg', '', 'Qua', '', 'Sex', ''];

/** Formata horas para exibição em pt-BR (até 2 casas, sem zeros à toa). */
function formatHoras(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  return rounded.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

/** Formata uma chave de dia 'YYYY-MM-DD' para 'dd/mm/aaaa'. */
function formatData(dayKey: string): string {
  const [year, month, day] = dayKey.split('-');
  return `${day}/${month}/${year}`;
}

/**
 * Heatmap no estilo do gráfico de contribuições do GitHub. É puramente
 * presentacional: recebe dados por props e não acessa repositório/localStorage.
 */
export function Heatmap({
  entries,
  categories,
  endKey,
  weeks = 53,
  categoryId = null,
}: HeatmapProps) {
  const effectiveEndKey = endKey ?? toDayKey(new Date());

  const columns = React.useMemo(
    () => buildHeatmapWeeks(effectiveEndKey, weeks),
    [effectiveEndKey, weeks]
  );

  const byDay = React.useMemo(
    () =>
      hoursByDay(entries, categoryId ? { categoryId } : undefined),
    [entries, categoryId]
  );

  const max = React.useMemo(() => {
    const values = Object.values(byDay);
    return values.length ? Math.max(...values) : 0;
  }, [byDay]);

  const color: PaletteColor | null = React.useMemo(() => {
    if (!categoryId) return null;
    return categories.find((c) => c.id === categoryId)?.color ?? null;
  }, [categoryId, categories]);

  const categoryNameById = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of categories) map[c.id] = c.name;
    return map;
  }, [categories]);

  // Rótulos de mês: para cada coluna, se o mês da primeira semana mudou em
  // relação à coluna anterior, mostramos o nome do mês acima dela.
  const monthLabels = React.useMemo(() => {
    const labels: string[] = [];
    let lastMonth = -1;
    for (const column of columns) {
      const firstDay = column.find((k) => k !== '');
      if (!firstDay) {
        labels.push('');
        continue;
      }
      const month = parseDayKey(firstDay).getMonth();
      if (month !== lastMonth) {
        labels.push(MESES_PT[month]);
        lastMonth = month;
      } else {
        labels.push('');
      }
    }
    return labels;
  }, [columns]);

  function tooltipFor(dayKey: string): string {
    if (dayKey === '') return '';
    const total = byDay[dayKey] ?? 0;
    const dataFmt = formatData(dayKey);
    if (total <= 0) {
      return `${dataFmt}: sem horas registradas`;
    }
    const base = `${dataFmt}: ${formatHoras(total)}h`;
    // Sem filtro, detalhamos por categoria.
    if (!categoryId) {
      const breakdown = hoursByCategoryForDay(entries, dayKey);
      const parts = Object.entries(breakdown).map(
        ([catId, h]) =>
          `${categoryNameById[catId] ?? 'Sem categoria'}: ${formatHoras(h)}h`
      );
      if (parts.length) return `${base} (${parts.join(', ')})`;
    }
    return base;
  }

  return (
    <div className="w-full overflow-x-auto">
      <div className="inline-flex gap-2">
        {/* Rótulos de dia da semana à esquerda. */}
        <div
          aria-hidden="true"
          className="mt-[1.125rem] flex flex-col gap-[3px] pr-1 text-[10px] text-muted-foreground"
        >
          {WEEKDAY_LABELS.map((label, i) => (
            <div key={i} className="flex h-[12px] items-center leading-none">
              {label}
            </div>
          ))}
        </div>

        <div>
          {/* Rótulos de mês no topo. */}
          <div className="mb-1 flex gap-[3px]">
            {monthLabels.map((label, i) => (
              <div
                key={i}
                aria-hidden="true"
                className="w-[12px] text-[10px] text-muted-foreground"
              >
                {label}
              </div>
            ))}
          </div>

          {/* Grade: colunas-semana. */}
          <div
            role="grid"
            aria-label="Mapa de horas trabalhadas por dia"
            className="flex gap-[3px]"
          >
            {columns.map((column, colIndex) => (
              <div key={colIndex} role="row" className="flex flex-col gap-[3px]">
                {column.map((dayKey, rowIndex) => {
                  if (dayKey === '') {
                    return (
                      <div
                        key={rowIndex}
                        role="gridcell"
                        aria-hidden="true"
                        className="h-[12px] w-[12px] rounded-[2px]"
                      />
                    );
                  }
                  const hours = byDay[dayKey] ?? 0;
                  const level = intensityLevel(hours, max);
                  const label = tooltipFor(dayKey);
                  return (
                    <div
                      key={rowIndex}
                      role="gridcell"
                      data-level={level}
                      data-day={dayKey}
                      title={label}
                      aria-label={label}
                      className={cn(
                        'h-[12px] w-[12px] rounded-[2px] ring-1 ring-inset ring-black/5 dark:ring-white/5',
                        intensityClass(color, level)
                      )}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
