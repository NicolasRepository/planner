import { describe, it, expect } from 'vitest';
import {
  toDayKey,
  parseDayKey,
  addDays,
  startOfWeekSunday,
  eachDayInRange,
  buildHeatmapWeeks,
  dayKeysForPeriod,
  heatmapEndKeyForPeriod,
  heatmapWeeksForPeriod,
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

describe('dayKeysForPeriod', () => {
  describe('week', () => {
    it('retorna 7 chaves de domingo a sábado cobrindo refDate', () => {
      // 2024-06-19 é uma quarta-feira; a semana vai de 2024-06-16 (domingo) a
      // 2024-06-22 (sábado).
      const keys = dayKeysForPeriod('week', new Date(2024, 5, 19));
      expect(keys).toHaveLength(7);
      expect(keys[0]).toBe('2024-06-16');
      expect(keys[6]).toBe('2024-06-22');
      expect(keys).toContain('2024-06-19');
    });

    it('retorna a própria semana quando refDate já é domingo', () => {
      const keys = dayKeysForPeriod('week', new Date(2024, 5, 16));
      expect(keys[0]).toBe('2024-06-16');
      expect(keys[6]).toBe('2024-06-22');
    });
  });

  describe('month', () => {
    it('retorna do dia 01 ao último dia, em ordem crescente', () => {
      const keys = dayKeysForPeriod('month', new Date(2024, 6, 10)); // julho
      expect(keys[0]).toBe('2024-07-01');
      expect(keys[keys.length - 1]).toBe('2024-07-31');
      expect(keys).toHaveLength(31);
      // Ordem crescente estável.
      const sorted = [...keys].sort();
      expect(keys).toEqual(sorted);
    });

    it('resolve fevereiro de ano bissexto com 29 dias', () => {
      const keys = dayKeysForPeriod('month', new Date(2024, 1, 15));
      expect(keys).toHaveLength(29);
      expect(keys[0]).toBe('2024-02-01');
      expect(keys[keys.length - 1]).toBe('2024-02-29');
    });

    it('resolve fevereiro de ano não bissexto com 28 dias', () => {
      const keys = dayKeysForPeriod('month', new Date(2023, 1, 15));
      expect(keys).toHaveLength(28);
      expect(keys[0]).toBe('2023-02-01');
      expect(keys[keys.length - 1]).toBe('2023-02-28');
    });
  });

  describe('year', () => {
    it('retorna 366 chaves em ano bissexto, de 01-01 a 12-31', () => {
      const keys = dayKeysForPeriod('year', new Date(2024, 6, 10));
      expect(keys).toHaveLength(366);
      expect(keys[0]).toBe('2024-01-01');
      expect(keys[keys.length - 1]).toBe('2024-12-31');
    });

    it('retorna 365 chaves em ano não bissexto, de 01-01 a 12-31', () => {
      const keys = dayKeysForPeriod('year', new Date(2023, 6, 10));
      expect(keys).toHaveLength(365);
      expect(keys[0]).toBe('2023-01-01');
      expect(keys[keys.length - 1]).toBe('2023-12-31');
    });
  });
});

describe('heatmapEndKeyForPeriod', () => {
  it('week: usa o sábado da semana quando não ultrapassa refDate', () => {
    // refDate = sábado 2024-06-22; fim da semana é o próprio sábado.
    expect(heatmapEndKeyForPeriod('week', new Date(2024, 5, 22))).toBe(
      '2024-06-22',
    );
  });

  it('limita o endKey a refDate quando a janela termina no futuro', () => {
    // Quarta 2024-06-19: a semana vai até sábado 2024-06-22, mas o fim não pode
    // passar de refDate.
    expect(heatmapEndKeyForPeriod('week', new Date(2024, 5, 19))).toBe(
      '2024-06-19',
    );
    // Meio do mês: fim limitado a refDate, não ao dia 31.
    expect(heatmapEndKeyForPeriod('month', new Date(2024, 6, 10))).toBe(
      '2024-07-10',
    );
  });

  it('month: usa o último dia quando refDate é o fim do mês', () => {
    expect(heatmapEndKeyForPeriod('month', new Date(2024, 1, 29))).toBe(
      '2024-02-29',
    );
  });

  it('year: janela móvel — o fim é sempre hoje (toDayKey(refDate))', () => {
    // Meio do ano: o fim é o próprio refDate (hoje), não 12-31.
    expect(heatmapEndKeyForPeriod('year', new Date(2024, 6, 10))).toBe(
      '2024-07-10',
    );
    // Fim do ano: ainda é o próprio refDate.
    expect(heatmapEndKeyForPeriod('year', new Date(2024, 11, 31))).toBe(
      '2024-12-31',
    );
    // Regressão do CI: no 1º de janeiro o fim é o próprio dia (hoje), e a visão
    // anual continua cheia (ver heatmapWeeksForPeriod). A semântica antiga de
    // "1º de janeiro até hoje" dava ~1 semana aqui.
    expect(heatmapEndKeyForPeriod('year', new Date(2027, 0, 1))).toBe(
      '2027-01-01',
    );
  });

  it('nunca retorna uma data posterior a refDate', () => {
    const refKey = '2024-03-05';
    for (const period of ['week', 'month', 'year'] as const) {
      expect(
        heatmapEndKeyForPeriod(period, new Date(2024, 2, 5)) <= refKey,
      ).toBe(true);
    }
  });
});

describe('heatmapWeeksForPeriod', () => {
  it('week: sempre 1 coluna', () => {
    expect(heatmapWeeksForPeriod('week', new Date(2024, 5, 19))).toBe(1);
    expect(heatmapWeeksForPeriod('week', new Date(2024, 5, 16))).toBe(1);
  });

  it('month: entre 4 e 6 colunas cobrindo o primeiro e o último dia visível', () => {
    // Fevereiro de 2024 termina no mês; usa o último dia (29) como fim.
    const weeks = heatmapWeeksForPeriod('month', new Date(2024, 1, 29));
    expect(weeks).toBeGreaterThanOrEqual(4);
    expect(weeks).toBeLessThanOrEqual(6);
    // As colunas do heatmap devem conter o primeiro e o último dia da janela.
    const endKey = heatmapEndKeyForPeriod('month', new Date(2024, 1, 29));
    const columns = buildHeatmapWeeks(endKey, weeks);
    const flat = columns.flat();
    expect(flat).toContain('2024-02-01');
    expect(flat).toContain('2024-02-29');
  });

  it('year: visão anual móvel estilo GitHub — sempre 53 colunas', () => {
    // A janela do ano não depende mais do dia do ano civil: é sempre a visão
    // cheia dos últimos ~12 meses (53 colunas-semana) terminando em hoje.
    expect(heatmapWeeksForPeriod('year', new Date(2024, 11, 31))).toBe(53);
    expect(heatmapWeeksForPeriod('year', new Date(2024, 6, 10))).toBe(53);
  });

  it('year: no 1º de janeiro a visão anual continua cheia (regressão do CI)', () => {
    // Regressão: no 1º de janeiro de 2027 a semântica antiga ("1º de janeiro até
    // hoje") dava ~1 coluna / ~6 células e quebrava a visão anual. Agora são 53
    // colunas e o endKey é o próprio 1º de janeiro (hoje).
    const refDate = new Date(2027, 0, 1);
    expect(heatmapWeeksForPeriod('year', refDate)).toBe(53);

    const endKey = heatmapEndKeyForPeriod('year', refDate);
    expect(endKey).toBe('2027-01-01');

    const columns = buildHeatmapWeeks(endKey, heatmapWeeksForPeriod('year', refDate));
    const flat = columns.flat();
    // Células reais (não vazias) muito acima de 300 — a visão anual cheia.
    const reais = flat.filter((key) => key !== '');
    expect(reais.length).toBeGreaterThan(300);
    // A janela termina em hoje e cobre os ~12 meses anteriores.
    expect(flat).toContain('2027-01-01');
    expect(flat).toContain('2026-01-11'); // ~12 meses antes, dentro da janela
  });
});
