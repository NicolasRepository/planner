import * as React from 'react';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { totalHours } from '@/lib/planner/aggregate';
import { swatchClass } from '@/lib/planner/palette';
import type { Category, TimeEntry } from '@/lib/planner/types';
import { cn } from '@/lib/utils';

export interface SummaryProps {
  entries: TimeEntry[];
  categories: Category[];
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
 * detalhamento por categoria com a cor de cada uma. Pura/presentacional.
 */
export function Summary({ entries, categories, categoryId = null }: SummaryProps) {
  const total = React.useMemo(
    () => totalHours(entries, categoryId ? { categoryId } : undefined),
    [entries, categoryId]
  );

  // Detalhamento por categoria (respeitando o filtro: se houver, só ela).
  const breakdown = React.useMemo(() => {
    const visibleCategories = categoryId
      ? categories.filter((c) => c.id === categoryId)
      : categories;
    return visibleCategories
      .map((category) => ({
        category,
        hours: totalHours(entries, { categoryId: category.id }),
      }))
      .filter((row) => row.hours > 0);
  }, [entries, categories, categoryId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Resumo</CardTitle>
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
