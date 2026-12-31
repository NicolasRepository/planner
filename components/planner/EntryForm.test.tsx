import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test/helpers';
import { EntryForm } from '@/components/planner/EntryForm';
import type { Category } from '@/lib/planner/types';

const categories: Category[] = [
  { id: 'c1', name: 'Estudos', color: 'blue' },
  { id: 'c2', name: 'Projeto', color: 'green' },
];

describe('EntryForm', () => {
  it('submete dados válidos chamando onSubmit com o payload correto', async () => {
    const onSubmit = vi.fn();
    renderWithProviders(
      <EntryForm categories={categories} onSubmit={onSubmit} />
    );

    await userEvent.selectOptions(screen.getByLabelText('Categoria'), 'c2');
    await userEvent.type(screen.getByLabelText('Horas'), '1.5');
    // Inputs de data são melhor manipulados com um change direto no jsdom.
    fireEvent.change(screen.getByLabelText('Data'), {
      target: { value: '2024-01-10' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Registrar' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      categoryId: 'c2',
      date: '2024-01-10',
      hours: 1.5,
      note: undefined,
    });
    expect(screen.getByRole('status')).toHaveTextContent(
      'Lançamento registrado.'
    );
  });

  it('bloqueia o submit e mostra erro quando as horas são inválidas', async () => {
    const onSubmit = vi.fn();
    renderWithProviders(
      <EntryForm categories={categories} onSubmit={onSubmit} />
    );

    await userEvent.selectOptions(screen.getByLabelText('Categoria'), 'c1');
    await userEvent.type(screen.getByLabelText('Horas'), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText('Informe um número de horas maior que zero.')
    ).toBeInTheDocument();
  });

  it('exige categoria selecionada', async () => {
    const onSubmit = vi.fn();
    renderWithProviders(
      <EntryForm categories={categories} onSubmit={onSubmit} />
    );

    await userEvent.type(screen.getByLabelText('Horas'), '2');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Selecione uma categoria.')).toBeInTheDocument();
  });
});
