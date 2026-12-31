import * as React from 'react';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { totalHoursInRange } from '@/lib/planner/aggregate';
import { swatchClass } from '@/lib/planner/palette';
import type { Category, TimeEntry } from '@/lib/planner/types';
import { cn } from '@/lib/utils';

export interface SummaryProps {
  entries: TimeEntry[];
  categories: Category[];
  /**
   * Chaves de dia 'YYYY-MM-DD' da janela renderizada (as mesmas do heatmap).
   * O resumo soma apenas lançamentos cujos dias estão aqui, para que o texto
   * "do período" seja fiel ao que está visível.
   */
  dayKeys: Iterable<string>;
  /** Categoria ativa no filtro, ou null para "Todas". */
  categoryId?: string | null;
}

/** Formata horas para exibição em pt-BR. */
function formatHoras(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  return rounded.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

/**
 * Resumo do período visível (respeita o filtro ativo): total de horas e
 * detalhamento por categoria com a cor de cada uma. Soma apenas os lançamentos
 * dentro da janela (`dayKeys`) renderizada pelo heatmap, para que o resumo e o
 * heatmap sempre concordem. Pura/presentacional.
 */
export function Summary({
  entries,
  categories,
  dayKeys,
  categoryId = null,
}: SummaryProps) {
  // Normaliza a janela para um Set estável, usado por todos os cálculos abaixo.
  const windowKeys = React.useMemo(
    () => (dayKeys instanceof Set ? dayKeys : new Set(dayKeys)),
    [dayKeys]
  );

  const total = React.useMemo(
    () =>
      totalHoursInRange(
        entries,
        windowKeys,
        categoryId ? { categoryId } : undefined
      ),
    [entries, windowKeys, categoryId]
  );

  // Detalhamento por categoria (respeitando o filtro: se houver, só ela).
  const breakdown = React.useMemo(() => {
    const visibleCategories = categoryId
      ? categories.filter((c) => c.id === categoryId)
      : categories;
    return visibleCategories
      .map((category) => ({
        category,
        hours: totalHoursInRange(entries, windowKeys, {
          categoryId: category.id,
        }),
      }))
      .filter((row) => row.hours > 0);
  }, [entries, categories, windowKeys, categoryId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Resumo do período</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-sm text-muted-foreground">Total de horas</p>
          <p className="text-2xl font-semibold">{formatHoras(total)}h</p>
        </div>

        {breakdown.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma hora registrada no período.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {breakdown.map(({ category, hours }) => (
              <li
                key={category.id}
                className="flex items-center gap-2 text-sm"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-3 w-3 shrink-0 rounded-full',
                    swatchClass(category.color)
                  )}
                />
                <span className="flex-1">{category.name}</span>
                <span className="font-medium">{formatHoras(hours)}h</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
