import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test/helpers';
import { CategoryManager } from '@/components/planner/CategoryManager';
import type { Category } from '@/lib/planner/types';

const categories: Category[] = [
  { id: 'c1', name: 'Estudos', color: 'blue' },
];

describe('CategoryManager', () => {
  it('adiciona chamando onAdd com nome e cor', async () => {
    const onAdd = vi.fn();
    renderWithProviders(
      <CategoryManager
        categories={categories}
        onAdd={onAdd}
        onRename={vi.fn()}
        onRemove={vi.fn()}
      />
    );
    await userEvent.type(
      screen.getByLabelText('Nome da categoria'),
      'Leitura'
    );
    await userEvent.selectOptions(screen.getByLabelText('Cor'), 'red');
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(onAdd).toHaveBeenCalledWith('Leitura', 'red');
  });

  it('não chama onAdd e mostra erro quando o nome está vazio', async () => {
    const onAdd = vi.fn();
    renderWithProviders(
      <CategoryManager
        categories={categories}
        onAdd={onAdd}
        onRename={vi.fn()}
        onRemove={vi.fn()}
      />
    );
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(onAdd).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Informe um nome para a categoria.'
    );
  });

  it('exige confirmação antes de remover', async () => {
    const onRemove = vi.fn();
    renderWithProviders(
      <CategoryManager
        categories={categories}
        onAdd={vi.fn()}
        onRename={vi.fn()}
        onRemove={onRemove}
      />
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Excluir Estudos' })
    );
    // Ainda não removeu: só pediu confirmação.
    expect(onRemove).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirmar exclusão' })
    );
    expect(onRemove).toHaveBeenCalledWith('c1');
  });

  it('renomeia inline chamando onRename', async () => {
    const onRename = vi.fn();
    renderWithProviders(
      <CategoryManager
        categories={categories}
        onAdd={vi.fn()}
        onRename={onRename}
        onRemove={vi.fn()}
      />
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Renomear Estudos' })
    );
    const input = screen.getByLabelText('Novo nome da categoria');
    await userEvent.clear(input);
    await userEvent.type(input, 'Estudo focado');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onRename).toHaveBeenCalledWith('c1', 'Estudo focado');
  });
});
