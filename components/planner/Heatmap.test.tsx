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
  it('renderiza um gridcell por dia dentro do intervalo (sem contar preenchimento)', () => {
    // endKey 2024-01-06 é um sábado, então as 4 semanas ficam cheias: 28 dias
    // reais, nenhum preenchimento. Células de preenchimento não têm role.
    renderWithProviders(
      <Heatmap
        entries={[]}
        categories={categories}
        endKey="2024-01-06"
        weeks={4}
      />
    );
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

  it('expõe a grade com uma linha por dia da semana (7 linhas)', () => {
    renderWithProviders(
      <Heatmap entries={[]} categories={categories} endKey="2024-01-06" weeks={2} />
    );
    const grid = screen.getByRole('grid', {
      name: 'Mapa de horas trabalhadas por dia',
    });
    // Cada linha é um dia da semana (domingo..sábado), independente do nº de semanas.
    const rows = within(grid).getAllByRole('row');
    expect(rows).toHaveLength(7);
    // Cada linha abre com um cabeçalho de dia da semana nomeado para a AT.
    expect(within(rows[0]).getByRole('rowheader')).toHaveAccessibleName(
      'Domingo'
    );
    expect(within(rows[6]).getByRole('rowheader')).toHaveAccessibleName(
      'Sábado'
    );
  });

  it('não marca células de preenchimento como gridcell', () => {
    // endKey numa quarta-feira: a última coluna tem dias após a quarta (qui..sáb)
    // como preenchimento. Esses não podem ser gridcells.
    renderWithProviders(
      <Heatmap entries={[]} categories={categories} endKey="2024-01-03" weeks={2} />
    );
    // 2 semanas = 14 posições; 3 de preenchimento (qui/sex/sáb da semana atual)
    // => 11 dias reais.
    expect(screen.getAllByRole('gridcell')).toHaveLength(11);
  });

  it('sem filtro, colore a célula pela cor da categoria dominante do dia', () => {
    // No dia 03/01 há 3h de "Estudos" (blue) e 1h de "Projeto" (green). Sem
    // filtro, a célula deve usar uma classe da escala azul (não verde nem a
    // neutra emerald).
    const entries: TimeEntry[] = [
      { id: 'e1', categoryId: 'c1', date: '2024-01-03', hours: 3 },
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
    expect(cell).not.toBeNull();
    const className = cell?.className ?? '';
    expect(className).toMatch(/\bbg-blue-/);
    expect(className).not.toMatch(/\bbg-green-/);
    expect(className).not.toMatch(/\bbg-emerald-/);
  });

  it('escala a intensidade pela janela visível, ignorando dias fora dela', () => {
    // Um dia dentro da janela com 2h e um dia MUITO fora da janela com 100h.
    // O dia de 100h não pode achatar a cor do dia visível: com o max limitado à
    // janela (2h), o dia de 2h satura em level 4.
    const entries: TimeEntry[] = [
      { id: 'e1', categoryId: 'c1', date: '2024-01-03', hours: 2 },
      { id: 'e2', categoryId: 'c1', date: '2030-01-01', hours: 100 },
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
  });
});
