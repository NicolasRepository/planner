import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test/helpers';
import { ActivityFilter } from '@/components/planner/ActivityFilter';
import type { Category } from '@/lib/planner/types';

const categories: Category[] = [
  { id: 'c1', name: 'Estudos', color: 'blue' },
  { id: 'c2', name: 'Projeto', color: 'green' },
];

describe('ActivityFilter', () => {
  it('chama onChange com o id da categoria selecionada', async () => {
    const onChange = vi.fn();
    renderWithProviders(
      <ActivityFilter
        categories={categories}
        selectedId={null}
        onChange={onChange}
      />
    );
    await userEvent.selectOptions(screen.getByLabelText('Atividade'), 'c2');
    expect(onChange).toHaveBeenCalledWith('c2');
  });

  it('chama onChange com null ao escolher "Todas"', async () => {
    const onChange = vi.fn();
    renderWithProviders(
      <ActivityFilter
        categories={categories}
        selectedId="c1"
        onChange={onChange}
      />
    );
    await userEvent.selectOptions(
      screen.getByLabelText('Atividade'),
      'Todas'
    );
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
