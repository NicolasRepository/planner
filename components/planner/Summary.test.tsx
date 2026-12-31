import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/helpers';
import { Summary } from '@/components/planner/Summary';
import type { Category, TimeEntry } from '@/lib/planner/types';

const categories: Category[] = [
  { id: 'c1', name: 'Estudos', color: 'blue' },
  { id: 'c2', name: 'Projeto', color: 'green' },
];

const entries: TimeEntry[] = [
  { id: 'e1', categoryId: 'c1', date: '2024-01-03', hours: 2 },
  { id: 'e2', categoryId: 'c2', date: '2024-01-04', hours: 1.5 },
];

describe('Summary', () => {
  it('mostra o total geral e o detalhamento por categoria', () => {
    renderWithProviders(
      <Summary entries={entries} categories={categories} categoryId={null} />
    );
    expect(screen.getByText('3,5h')).toBeInTheDocument();
    expect(screen.getByText('Estudos')).toBeInTheDocument();
    expect(screen.getByText('Projeto')).toBeInTheDocument();
  });

  it('respeita o filtro por categoria', () => {
    renderWithProviders(
      <Summary entries={entries} categories={categories} categoryId="c1" />
    );
    expect(screen.getByText('2h')).toBeInTheDocument();
    expect(screen.queryByText('Projeto')).not.toBeInTheDocument();
  });
});
