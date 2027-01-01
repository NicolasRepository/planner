import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PlannerApp } from '@/components/planner/PlannerApp';
import { renderWithProviders } from '@/test/helpers';
import { toDayKey } from '@/lib/planner/date';
import {
  AsyncLocalStoragePlannerRepository,
  STORAGE_KEY,
  createDefaultState,
  type AsyncPlannerRepository,
  type PlannerLoadResult,
} from '@/lib/planner/repository';
import type { PlannerState } from '@/lib/planner/types';

// Estes testes exercitam o caminho real de wiring + agregação do container:
// adicionar categoria -> registrar horas -> ver o total do resumo e a célula do
// heatmap do dia mudarem; e aplicar um filtro para restringir a visão. Não há
// valores estáticos assumidos: tudo é derivado do que foi lançado.

describe('PlannerApp (integração)', () => {
  beforeEach(() => {
    // localStorage limpo a cada teste para não vazar estado entre eles.
    window.localStorage.clear();
  });

  /** Lê o total de horas exibido no cartão "Resumo". */
  function getResumoTotal(): string {
    // O total aparece logo abaixo do rótulo "Total de horas".
    const label = screen.getByText('Total de horas');
    const valor = label.nextElementSibling;
    expect(valor, 'valor do total não encontrado').not.toBeNull();
    return valor!.textContent ?? '';
  }

  it('adicionar categoria e registrar horas atualiza o resumo e o heatmap', async () => {
    const user = userEvent.setup();
    const repository = new AsyncLocalStoragePlannerRepository();
    renderWithProviders(<PlannerApp repository={repository} />);

    // Espera o container montar (load assíncrono resolve) e sair do esqueleto.
    await waitFor(() =>
      expect(screen.getByText('Registrar horas')).toBeInTheDocument(),
    );

    // Começa zerado (estado padrão não tem lançamentos).
    expect(getResumoTotal()).toContain('0h');

    // 1) Cria uma categoria nova (há um único botão "Adicionar" na página).
    await user.type(
      screen.getByLabelText('Nome da categoria'),
      'Leitura técnica',
    );
    await user.click(screen.getByRole('button', { name: 'Adicionar' }));

    // A categoria aparece na lista do gerenciador. "Leitura técnica" repete em
    // vários lugares (lista, <option> do formulário e do filtro), então
    // desambiguamos pelo botão de exclusão, exclusivo da linha da lista.
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Excluir Leitura técnica' }),
      ).toBeInTheDocument(),
    );

    // 2) Registra horas de hoje para a nova categoria.
    const hoje = toDayKey(new Date());
    await user.selectOptions(
      screen.getByLabelText('Categoria'),
      'Leitura técnica',
    );
    await user.clear(screen.getByLabelText('Horas'));
    await user.type(screen.getByLabelText('Horas'), '3');
    await user.click(screen.getByRole('button', { name: 'Registrar' }));

    // 3) O total do resumo reflete as 3 horas lançadas.
    await waitFor(() => expect(getResumoTotal()).toContain('3h'));

    // 4) A célula do heatmap de hoje fica com intensidade > 0.
    const celulaHoje = document.querySelector(`[data-day="${hoje}"]`);
    expect(celulaHoje, 'célula de hoje não encontrada').not.toBeNull();
    expect(Number(celulaHoje!.getAttribute('data-level'))).toBeGreaterThan(0);

    // 5) Persistência: o repositório gravou o lançamento no localStorage.
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(raw).toContain('Leitura técnica');
  });

  it('aplicar um filtro de atividade restringe o resumo à categoria escolhida', async () => {
    const user = userEvent.setup();
    const repository = new AsyncLocalStoragePlannerRepository();
    renderWithProviders(<PlannerApp repository={repository} />);

    await waitFor(() =>
      expect(screen.getByText('Registrar horas')).toBeInTheDocument(),
    );

    const categoriaSelect = screen.getByLabelText('Categoria');
    const horasInput = screen.getByLabelText('Horas');
    const registrar = screen.getByRole('button', { name: 'Registrar' });

    // Usa as duas categorias padrão semeadas (Estudos, Projeto pessoal).
    await user.selectOptions(categoriaSelect, 'Estudos');
    await user.clear(horasInput);
    await user.type(horasInput, '2');
    await user.click(registrar);
    await waitFor(() => expect(getResumoTotal()).toContain('2h'));

    await user.selectOptions(categoriaSelect, 'Projeto pessoal');
    await user.clear(horasInput);
    await user.type(horasInput, '5');
    await user.click(registrar);

    // Sem filtro: total combinado 7h.
    await waitFor(() => expect(getResumoTotal()).toContain('7h'));

    // Filtra por "Estudos": resumo passa a mostrar só 2h.
    await user.selectOptions(screen.getByLabelText('Atividade'), 'Estudos');
    await waitFor(() => expect(getResumoTotal()).toContain('2h'));
    expect(getResumoTotal()).not.toContain('7h');

    // Filtra por "Projeto pessoal": resumo mostra 5h.
    await user.selectOptions(
      screen.getByLabelText('Atividade'),
      'Projeto pessoal',
    );
    await waitFor(() => expect(getResumoTotal()).toContain('5h'));

    // Volta para "Todas": 7h de novo.
    await user.selectOptions(screen.getByLabelText('Atividade'), 'Todas');
    await waitFor(() => expect(getResumoTotal()).toContain('7h'));
  });

  it('trocar o período para "Semana" restringe a janela do heatmap e do resumo', async () => {
    const user = userEvent.setup();
    const repository = new AsyncLocalStoragePlannerRepository();
    renderWithProviders(<PlannerApp repository={repository} />);

    await waitFor(() =>
      expect(screen.getByText('Registrar horas')).toBeInTheDocument(),
    );

    /** Conta as células reais do heatmap (cada uma tem data-day='YYYY-MM-DD'). */
    function contarCelulas(): number {
      return document.querySelectorAll('[data-day]').length;
    }

    // Padrão 'Ano': janela anual (~53 semanas -> centenas de células).
    const celulasAno = contarCelulas();
    expect(celulasAno).toBeGreaterThan(300);

    // Troca o período para 'Semana' via o filtro de período.
    await user.selectOptions(screen.getByLabelText('Período'), 'Semana');

    // A janela encolhe para a semana corrente (no máximo 7 células, porque a
    // semana vai de domingo a sábado e dias futuros ficam vazios).
    await waitFor(() => expect(contarCelulas()).toBeLessThan(celulasAno));
    expect(contarCelulas()).toBeLessThanOrEqual(7);

    // Um lançamento fora da semana corrente (40 dias atrás) não entra na janela
    // da semana, então o resumo continua zerado. Garante que heatmap e resumo
    // concordam sobre a mesma janela restrita.
    const foraDaSemana = toDayKey(
      new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
    );
    expect(
      document.querySelector(`[data-day="${foraDaSemana}"]`),
      'dia de 40 dias atrás não deveria estar na janela da semana',
    ).toBeNull();
    expect(getResumoTotal()).toContain('0h');
  });
});

// Garante que uma FALHA de load NUNCA dispara um save destrutivo. Este é o
// cenário de perda de dados do review v1: um backend durável que erra na
// leitura não pode ser sobrescrito pelo estado padrão semeado.
describe('PlannerApp (load falho não grava por cima do backend)', () => {
  /**
   * Repositório falso que SINALIZA falha no load (ok: false) e registra se
   * save() foi chamado. Não faz rede; satisfaz AsyncPlannerRepository.
   */
  class FailingLoadRepository implements AsyncPlannerRepository {
    public saveCalls: PlannerState[] = [];

    load(): Promise<PlannerLoadResult> {
      // Estado seguro só para render; ok: false = "não grave isto de volta".
      return Promise.resolve({ ok: false, state: createDefaultState() });
    }

    save(state: PlannerState): Promise<void> {
      this.saveCalls.push(state);
      return Promise.resolve();
    }
  }

  it('não chama save() quando o load falhou e mostra um aviso não bloqueante', async () => {
    const repository = new FailingLoadRepository();
    renderWithProviders(<PlannerApp repository={repository} />);

    // A UI ainda monta e sai do esqueleto (estado seguro para render).
    await waitFor(() =>
      expect(screen.getByText('Registrar horas')).toBeInTheDocument(),
    );

    // Avisa, sem bloquear, que a sincronização falhou.
    expect(screen.getByRole('alert')).toHaveTextContent(
      /não foi possível sincronizar/i,
    );

    // Crítico: NENHUM save foi disparado — o backend não é sobrescrito pelo
    // estado padrão (sessão efetivamente somente-leitura após load falho).
    expect(repository.saveCalls).toEqual([]);
  });

  it('não grava nem mesmo após o usuário interagir, enquanto o load está falho', async () => {
    const user = userEvent.setup();
    const repository = new FailingLoadRepository();
    renderWithProviders(<PlannerApp repository={repository} />);

    await waitFor(() =>
      expect(screen.getByText('Registrar horas')).toBeInTheDocument(),
    );

    // O usuário adiciona uma categoria; o estado em memória muda, mas como o
    // load falhou a persistência fica desabilitada e nada é gravado.
    await user.type(
      screen.getByLabelText('Nome da categoria'),
      'Leitura técnica',
    );
    await user.click(screen.getByRole('button', { name: 'Adicionar' }));

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Excluir Leitura técnica' }),
      ).toBeInTheDocument(),
    );

    expect(repository.saveCalls).toEqual([]);
  });
});
