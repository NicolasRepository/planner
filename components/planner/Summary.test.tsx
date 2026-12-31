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

// Janela que cobre os dois dias dos lançamentos acima.
const windowKeys = ['2024-01-03', '2024-01-04'];

/**
 * Lê o total geral exibido no cartão (o `<p>` logo abaixo do rótulo "Total de
 * horas"). Desambigua do detalhamento por categoria, que pode repetir o mesmo
 * texto quando o total do período é igual ao valor da única categoria.
 */
function getTotalGeral(): string {
  const label = screen.getByText('Total de horas');
  const valor = label.nextElementSibling;
  expect(valor, 'valor do total não encontrado').not.toBeNull();
  return valor!.textContent ?? '';
}

describe('Summary', () => {
  it('mostra o total geral e o detalhamento por categoria', () => {
    renderWithProviders(
      <Summary
        entries={entries}
        categories={categories}
        dayKeys={windowKeys}
        categoryId={null}
      />
    );
    expect(screen.getByText('3,5h')).toBeInTheDocument();
    expect(screen.getByText('Estudos')).toBeInTheDocument();
    expect(screen.getByText('Projeto')).toBeInTheDocument();
  });

  it('respeita o filtro por categoria', () => {
    renderWithProviders(
      <Summary
        entries={entries}
        categories={categories}
        dayKeys={windowKeys}
        categoryId="c1"
      />
    );
    // Total geral = 2h (só a categoria filtrada "Estudos"); "Projeto" sai.
    expect(getTotalGeral()).toBe('2h');
    expect(screen.queryByText('Projeto')).not.toBeInTheDocument();
  });

  it('soma apenas os lançamentos dentro da janela informada', () => {
    // Janela só com o dia 03/01 (2h de Estudos); o lançamento de 04/01 (1,5h de
    // Projeto) fica fora e NÃO deve entrar no total nem no detalhamento.
    renderWithProviders(
      <Summary
        entries={entries}
        categories={categories}
        dayKeys={['2024-01-03']}
        categoryId={null}
      />
    );
    // Total geral = 2h (só o dia 03/01); o 1,5h de Projeto (04/01) fica fora.
    expect(getTotalGeral()).toBe('2h');
    expect(screen.queryByText('3,5h')).not.toBeInTheDocument();
    expect(screen.getByText('Estudos')).toBeInTheDocument();
    expect(screen.queryByText('Projeto')).not.toBeInTheDocument();
  });

  it('mostra o estado vazio quando não há horas na janela', () => {
    renderWithProviders(
      <Summary
        entries={entries}
        categories={categories}
        dayKeys={['2030-01-01']}
        categoryId={null}
      />
    );
    expect(screen.getByText('0h')).toBeInTheDocument();
    expect(
      screen.getByText('Nenhuma hora registrada no período.')
    ).toBeInTheDocument();
  });
});
