import { describe, it, expect } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/helpers';
import { Heatmap } from '@/components/planner/Heatmap';
import type { Category, TimeEntry } from '@/lib/planner/types';

const categories: Category[] = [
  { id: 'c1', name: 'Estudos', color: 'blue' },
  { id: 'c2', name: 'Projeto', color: 'green' },
];

describe('Heatmap', () => {
  it('renderiza 7 células por coluna-semana para N semanas', () => {
    renderWithProviders(
      <Heatmap
        entries={[]}
        categories={categories}
        endKey="2024-01-06"
        weeks={4}
      />
    );
    // 4 colunas * 7 linhas = 28 células (incluindo vazias com role gridcell).
    const cells = screen.getAllByRole('gridcell');
    expect(cells).toHaveLength(28);
  });

  it('dá intensidade não-zero e tooltip com data e horas a um dia com horas', () => {
    const entries: TimeEntry[] = [
      { id: 'e1', categoryId: 'c1', date: '2024-01-03', hours: 2 },
    ];
    renderWithProviders(
      <Heatmap
        entries={entries}
        categories={categories}
        endKey="2024-01-06"
        weeks={4}
      />
    );
    const cell = document.querySelector('[data-day="2024-01-03"]');
    expect(cell).not.toBeNull();
    expect(cell).toHaveAttribute('data-level', '4');
    const label = cell?.getAttribute('aria-label') ?? '';
    expect(label).toContain('03/01/2024');
    expect(label).toContain('2h');
  });

  it('detalha por categoria no tooltip quando sem filtro', () => {
    const entries: TimeEntry[] = [
      { id: 'e1', categoryId: 'c1', date: '2024-01-03', hours: 2 },
      { id: 'e2', categoryId: 'c2', date: '2024-01-03', hours: 1 },
    ];
    renderWithProviders(
      <Heatmap
        entries={entries}
        categories={categories}
        endKey="2024-01-06"
        weeks={4}
      />
    );
    const cell = document.querySelector('[data-day="2024-01-03"]');
    const label = cell?.getAttribute('aria-label') ?? '';
    expect(label).toContain('Estudos');
    expect(label).toContain('Projeto');
  });

  it('expõe a grade com rótulo acessível', () => {
    renderWithProviders(
      <Heatmap entries={[]} categories={categories} endKey="2024-01-06" weeks={2} />
    );
    const grid = screen.getByRole('grid', {
      name: 'Mapa de horas trabalhadas por dia',
    });
    expect(within(grid).getAllByRole('row')).toHaveLength(2);
  });
});
