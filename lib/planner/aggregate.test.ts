import { describe, it, expect } from 'vitest';
import {
  hoursByDay,
  totalHours,
  totalHoursInRange,
  maxHoursInRange,
  hoursByCategoryForDay,
  dominantCategoryForDay,
  intensityLevel,
} from '@/lib/planner/aggregate';
import type { TimeEntry } from '@/lib/planner/types';

const entries: TimeEntry[] = [
  { id: '1', categoryId: 'estudos', date: '2024-06-01', hours: 2 },
  { id: '2', categoryId: 'estudos', date: '2024-06-01', hours: 1.5 },
  { id: '3', categoryId: 'projeto', date: '2024-06-01', hours: 3 },
  { id: '4', categoryId: 'estudos', date: '2024-06-02', hours: 4 },
];

describe('hoursByDay', () => {
  it('soma as horas por dia', () => {
    expect(hoursByDay(entries)).toEqual({
      '2024-06-01': 6.5,
      '2024-06-02': 4,
    });
  });

  it('filtra por categoria quando informada', () => {
    expect(hoursByDay(entries, { categoryId: 'estudos' })).toEqual({
      '2024-06-01': 3.5,
      '2024-06-02': 4,
    });
  });

  it('retorna objeto vazio para lista vazia', () => {
    expect(hoursByDay([])).toEqual({});
  });
});

describe('totalHours', () => {
  it('soma o total geral', () => {
    expect(totalHours(entries)).toBe(10.5);
  });

  it('soma o total de uma categoria', () => {
    expect(totalHours(entries, { categoryId: 'projeto' })).toBe(3);
  });

  it('retorna 0 para lista vazia', () => {
    expect(totalHours([])).toBe(0);
  });
});

describe('totalHoursInRange', () => {
  it('soma apenas os lançamentos cujos dias estão na janela', () => {
    // Janela cobre só 2024-06-01; o dia 2024-06-02 (4h) fica de fora.
    expect(totalHoursInRange(entries, ['2024-06-01'])).toBe(6.5);
  });

  it('aceita um Set de chaves de dia', () => {
    expect(totalHoursInRange(entries, new Set(['2024-06-02']))).toBe(4);
  });

  it('respeita o filtro por categoria dentro da janela', () => {
    expect(
      totalHoursInRange(entries, ['2024-06-01', '2024-06-02'], {
        categoryId: 'estudos',
      }),
    ).toBe(7.5);
  });

  it('ignora lançamentos fora da janela mesmo com categoria casada', () => {
    // 'projeto' só lança em 2024-06-01; janela sem esse dia => 0.
    expect(
      totalHoursInRange(entries, ['2024-06-02'], { categoryId: 'projeto' }),
    ).toBe(0);
  });

  it('retorna 0 para janela vazia', () => {
    expect(totalHoursInRange(entries, [])).toBe(0);
  });
});

describe('maxHoursInRange', () => {
  it('considera o maior total diário apenas dentro da janela', () => {
    // Dentro de toda a janela: dia 06-01 soma 6.5, dia 06-02 soma 4 => max 6.5.
    expect(maxHoursInRange(entries, ['2024-06-01', '2024-06-02'])).toBe(6.5);
  });

  it('não deixa lançamentos fora da janela elevarem o max', () => {
    const comForaDaJanela: TimeEntry[] = [
      ...entries,
      // Dia enorme, porém fora da janela renderizada:
      { id: '99', categoryId: 'estudos', date: '2030-01-01', hours: 100 },
    ];
    // Janela só com 2024-06-02 (4h): o dia de 100h não pode entrar no max.
    expect(maxHoursInRange(comForaDaJanela, ['2024-06-02'])).toBe(4);
  });

  it('filtra por categoria ao calcular o max da janela', () => {
    // Em 2024-06-01, 'estudos' soma 3.5 (2 + 1.5), 'projeto' soma 3.
    expect(
      maxHoursInRange(entries, ['2024-06-01'], { categoryId: 'estudos' }),
    ).toBe(3.5);
  });

  it('retorna 0 quando não há horas na janela', () => {
    expect(maxHoursInRange(entries, ['2024-12-25'])).toBe(0);
    expect(maxHoursInRange([], ['2024-06-01'])).toBe(0);
  });
});

describe('hoursByCategoryForDay', () => {
  it('soma as horas por categoria em um dia', () => {
    expect(hoursByCategoryForDay(entries, '2024-06-01')).toEqual({
      estudos: 3.5,
      projeto: 3,
    });
  });

  it('retorna objeto vazio quando não há lançamentos no dia', () => {
    expect(hoursByCategoryForDay(entries, '2024-12-25')).toEqual({});
  });
});

describe('dominantCategoryForDay', () => {
  it('retorna a categoria com mais horas no dia', () => {
    // Em 2024-06-01: estudos 3.5 vs projeto 3 => estudos vence.
    expect(dominantCategoryForDay(entries, '2024-06-01')).toBe('estudos');
  });

  it('soma múltiplos lançamentos da mesma categoria antes de comparar', () => {
    // estudos aparece em dois lançamentos (2 + 1.5 = 3.5) e só assim supera
    // projeto (3). Se não somasse, cada lançamento isolado perderia.
    const data: TimeEntry[] = [
      { id: 'a', categoryId: 'projeto', date: '2024-06-10', hours: 3 },
      { id: 'b', categoryId: 'estudos', date: '2024-06-10', hours: 2 },
      { id: 'c', categoryId: 'estudos', date: '2024-06-10', hours: 1.5 },
    ];
    expect(dominantCategoryForDay(data, '2024-06-10')).toBe('estudos');
  });

  it('no empate, mantém a primeira categoria pela ordem de inserção', () => {
    // 'projeto' aparece primeiro e empata com 'estudos' em 4h => vence projeto.
    const empate: TimeEntry[] = [
      { id: 'a', categoryId: 'projeto', date: '2024-06-11', hours: 4 },
      { id: 'b', categoryId: 'estudos', date: '2024-06-11', hours: 4 },
    ];
    expect(dominantCategoryForDay(empate, '2024-06-11')).toBe('projeto');

    // Invertendo a ordem de inserção, o critério acompanha: vence estudos.
    const empateInvertido: TimeEntry[] = [
      { id: 'b', categoryId: 'estudos', date: '2024-06-11', hours: 4 },
      { id: 'a', categoryId: 'projeto', date: '2024-06-11', hours: 4 },
    ];
    expect(dominantCategoryForDay(empateInvertido, '2024-06-11')).toBe(
      'estudos',
    );
  });

  it('retorna null quando o dia não tem horas lançadas', () => {
    expect(dominantCategoryForDay(entries, '2024-12-25')).toBeNull();
    expect(dominantCategoryForDay([], '2024-06-01')).toBeNull();
  });
});

describe('intensityLevel', () => {
  it('retorna 0 quando não há horas', () => {
    expect(intensityLevel(0, 8)).toBe(0);
  });

  it('não lança e retorna 0 quando max <= 0', () => {
    expect(intensityLevel(5, 0)).toBe(0);
    expect(intensityLevel(5, -2)).toBe(0);
    expect(intensityLevel(0, 0)).toBe(0);
  });

  it('distribui em quartis de max', () => {
    expect(intensityLevel(2, 8)).toBe(1); // 25%
    expect(intensityLevel(4, 8)).toBe(2); // 50%
    expect(intensityLevel(6, 8)).toBe(3); // 75%
    expect(intensityLevel(8, 8)).toBe(4); // 100%
  });

  it('satura em 4 quando as horas excedem o max', () => {
    expect(intensityLevel(12, 8)).toBe(4);
  });
});
