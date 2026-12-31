import { describe, it, expect } from 'vitest';
import {
  toDayKey,
  parseDayKey,
  addDays,
  startOfWeekSunday,
  eachDayInRange,
  buildHeatmapWeeks,
} from '@/lib/planner/date';

describe('toDayKey', () => {
  it('usa as partes locais da data (não UTC), evitando erro de fuso', () => {
    // new Date(2024, 0, 1) é 01/01/2024 à meia-noite local, independente do
    // fuso do runner. toISOString() poderia virar 2023-12-31 em fusos a oeste.
    expect(toDayKey(new Date(2024, 0, 1))).toBe('2024-01-01');
  });

  it('preenche mês e dia com zero à esquerda', () => {
    expect(toDayKey(new Date(2024, 2, 5))).toBe('2024-03-05');
  });

  it('é estável perto da meia-noite local', () => {
    expect(toDayKey(new Date(2024, 5, 15, 0, 0, 0))).toBe('2024-06-15');
    expect(toDayKey(new Date(2024, 5, 15, 23, 59, 59))).toBe('2024-06-15');
  });
});

describe('parseDayKey', () => {
  it('é o inverso de toDayKey', () => {
    const key = '2024-07-20';
    expect(toDayKey(parseDayKey(key))).toBe(key);
  });

  it('retorna uma data local à meia-noite', () => {
    const date = parseDayKey('2024-07-20');
    expect(date.getFullYear()).toBe(2024);
    expect(date.getMonth()).toBe(6);
    expect(date.getDate()).toBe(20);
    expect(date.getHours()).toBe(0);
  });
});

describe('addDays', () => {
  it('soma dias atravessando o limite do mês', () => {
    expect(toDayKey(addDays(new Date(2024, 0, 31), 1))).toBe('2024-02-01');
  });

  it('aceita valores negativos', () => {
    expect(toDayKey(addDays(new Date(2024, 0, 1), -1))).toBe('2023-12-31');
  });

  it('não muta a data de entrada', () => {
    const original = new Date(2024, 0, 1);
    addDays(original, 5);
    expect(toDayKey(original)).toBe('2024-01-01');
  });
});

describe('startOfWeekSunday', () => {
  it('retorna o próprio dia quando já é domingo', () => {
    // 2024-06-16 é um domingo.
    const sunday = new Date(2024, 5, 16);
    expect(toDayKey(startOfWeekSunday(sunday))).toBe('2024-06-16');
  });

  it('retorna o domingo anterior para um dia no meio da semana', () => {
    // 2024-06-19 é uma quarta-feira; o domingo da semana é 2024-06-16.
    const wednesday = new Date(2024, 5, 19);
    expect(toDayKey(startOfWeekSunday(wednesday))).toBe('2024-06-16');
  });
});

describe('eachDayInRange', () => {
  it('é inclusivo nas duas pontas', () => {
    const keys = eachDayInRange(new Date(2024, 0, 1), new Date(2024, 0, 3));
    expect(keys).toEqual(['2024-01-01', '2024-01-02', '2024-01-03']);
  });

  it('retorna um único dia quando início e fim são iguais', () => {
    const keys = eachDayInRange(new Date(2024, 0, 1), new Date(2024, 0, 1));
    expect(keys).toEqual(['2024-01-01']);
  });

  it('retorna vazio quando o fim é anterior ao início', () => {
    const keys = eachDayInRange(new Date(2024, 0, 3), new Date(2024, 0, 1));
    expect(keys).toEqual([]);
  });
});

describe('buildHeatmapWeeks', () => {
  it('retorna o número pedido de colunas, cada uma com 7 linhas', () => {
    const weeks = buildHeatmapWeeks('2024-06-19', 4);
    expect(weeks).toHaveLength(4);
    for (const column of weeks) {
      expect(column).toHaveLength(7);
    }
  });

  it('ordena as colunas da mais antiga para a mais recente (domingo-primeiro)', () => {
    const weeks = buildHeatmapWeeks('2024-06-19', 2);
    // Última coluna contém o endKey; semana começa no domingo 2024-06-16.
    const lastColumn = weeks[weeks.length - 1];
    expect(lastColumn[0]).toBe('2024-06-16'); // domingo
    // Coluna anterior começa 7 dias antes.
    expect(weeks[0][0]).toBe('2024-06-09');
  });

  it('preenche com string vazia os dias após o endKey na semana atual', () => {
    // 2024-06-19 é quarta; dias de quinta a sábado ficam vazios.
    const weeks = buildHeatmapWeeks('2024-06-19', 1);
    const column = weeks[0];
    expect(column).toEqual([
      '2024-06-16',
      '2024-06-17',
      '2024-06-18',
      '2024-06-19',
      '',
      '',
      '',
    ]);
  });

  it('retorna vazio quando weeks <= 0', () => {
    expect(buildHeatmapWeeks('2024-06-19', 0)).toEqual([]);
    expect(buildHeatmapWeeks('2024-06-19', -3)).toEqual([]);
  });
});
