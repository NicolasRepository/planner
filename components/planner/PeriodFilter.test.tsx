import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test/helpers';
import { PeriodFilter } from '@/components/planner/PeriodFilter';

describe('PeriodFilter', () => {
  it('chama onChange com "week" ao escolher Semana', async () => {
    const onChange = vi.fn();
    renderWithProviders(<PeriodFilter value="year" onChange={onChange} />);
    await userEvent.selectOptions(screen.getByLabelText('Período'), 'Semana');
    expect(onChange).toHaveBeenCalledWith('week');
  });

  it('chama onChange com "month" ao escolher Mês', async () => {
    const onChange = vi.fn();
    renderWithProviders(<PeriodFilter value="year" onChange={onChange} />);
    await userEvent.selectOptions(screen.getByLabelText('Período'), 'Mês');
    expect(onChange).toHaveBeenCalledWith('month');
  });

  it('chama onChange com "year" ao escolher Ano', async () => {
    const onChange = vi.fn();
    renderWithProviders(<PeriodFilter value="week" onChange={onChange} />);
    await userEvent.selectOptions(screen.getByLabelText('Período'), 'Ano');
    expect(onChange).toHaveBeenCalledWith('year');
  });

  it('o Label "Período" rotula o select', () => {
    const onChange = vi.fn();
    renderWithProviders(<PeriodFilter value="year" onChange={onChange} />);
    const select = screen.getByLabelText('Período');
    expect(select.tagName).toBe('SELECT');
  });
});
