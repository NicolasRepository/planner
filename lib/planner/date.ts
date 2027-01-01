// Helpers de data puros e seguros quanto a fuso horário.
//
// Regra central: chaves de dia ('YYYY-MM-DD') são sempre derivadas das partes
// LOCAIS de uma Date (getFullYear/getMonth/getDate), nunca de toISOString(),
// que converte para UTC e causa erro de um dia a mais/menos perto da meia-noite.

/** Preenche com zero à esquerda até 2 dígitos. */
function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Converte uma Date para a chave de dia local 'YYYY-MM-DD'.
 * Usa as partes locais da data (não UTC) para evitar erro de fuso.
 */
export function toDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

/**
 * Converte uma chave de dia 'YYYY-MM-DD' para uma Date local à meia-noite.
 * O inverso de {@link toDayKey}.
 */
export function parseDayKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Retorna uma nova Date somando `n` dias (pode ser negativo). Opera em partes
 * locais; não muta a Date de entrada.
 */
export function addDays(date: Date, n: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

/**
 * Retorna o domingo (início de semana no estilo do gráfico do GitHub) da semana
 * que contém `date`, à meia-noite local. Não muta a entrada.
 */
export function startOfWeekSunday(date: Date): Date {
  const weekday = date.getDay(); // 0 = domingo ... 6 = sábado
  return addDays(date, -weekday);
}

/**
 * Retorna as chaves de dia de `start` a `end`, inclusive, em ordem crescente.
 * Se `end` for anterior a `start`, retorna um array vazio.
 */
export function eachDayInRange(start: Date, end: Date): string[] {
  const startKey = toDayKey(start);
  const endKey = toDayKey(end);
  const keys: string[] = [];

  let cursor = parseDayKey(startKey);
  const last = parseDayKey(endKey);
  while (toDayKey(cursor) <= toDayKey(last)) {
    keys.push(toDayKey(cursor));
    cursor = addDays(cursor, 1);
  }
  return keys;
}

/**
 * Monta as colunas de semana do heatmap no layout do gráfico de contribuições
 * do GitHub.
 *
 * - Cada coluna é uma semana com 7 posições (domingo..sábado).
 * - A última coluna é a semana que contém `endKey`.
 * - Retorna `weeks` colunas, da mais antiga (índice 0) para a mais recente.
 * - Dias fora do intervalo coberto (antes do início da primeira semana ou
 *   depois de `endKey`) são preenchidos com string vazia ''.
 */
export function buildHeatmapWeeks(endKey: string, weeks: number): string[][] {
  if (weeks <= 0) return [];

  const end = parseDayKey(endKey);
  const lastWeekStart = startOfWeekSunday(end);
  // Início da primeira (mais antiga) coluna.
  const firstWeekStart = addDays(lastWeekStart, -(weeks - 1) * 7);

  const columns: string[][] = [];
  for (let w = 0; w < weeks; w += 1) {
    const weekStart = addDays(firstWeekStart, w * 7);
    const column: string[] = [];
    for (let d = 0; d < 7; d += 1) {
      const day = addDays(weekStart, d);
      // Dias depois de endKey (na semana atual) ficam vazios.
      column.push(toDayKey(day) <= endKey ? toDayKey(day) : '');
    }
    columns.push(column);
  }
  return columns;
}

/**
 * Tipo de janela temporal usada pelos filtros de período do planner.
 *
 * - `'week'`: a semana do calendário (domingo a sábado) que contém a data.
 * - `'month'`: do dia 1 ao último dia do mês da data.
 * - `'year'`: de 1 de janeiro a 31 de dezembro do ano da data.
 */
export type PeriodKind = 'week' | 'month' | 'year';

/**
 * Retorna o primeiro dia da janela do período que contém `refDate`, à meia-noite
 * local. Usa apenas partes locais da data (nunca UTC).
 */
function periodStart(period: PeriodKind, refDate: Date): Date {
  const year = refDate.getFullYear();
  const month = refDate.getMonth();
  switch (period) {
    case 'week':
      return startOfWeekSunday(refDate);
    case 'month':
      return new Date(year, month, 1);
    case 'year':
      return new Date(year, 0, 1);
  }
}

/**
 * Retorna o último dia da janela do período que contém `refDate`, à meia-noite
 * local. Usa apenas partes locais da data (nunca UTC).
 *
 * O último dia do mês é obtido com `new Date(year, month + 1, 0)`, que "volta
 * um dia" do primeiro dia do mês seguinte e resolve corretamente fevereiro de
 * anos bissextos e não bissextos.
 */
function periodEnd(period: PeriodKind, refDate: Date): Date {
  const year = refDate.getFullYear();
  const month = refDate.getMonth();
  switch (period) {
    case 'week':
      // Sábado = domingo + 6 dias.
      return addDays(startOfWeekSunday(refDate), 6);
    case 'month':
      // Dia 0 do mês seguinte = último dia do mês atual.
      return new Date(year, month + 1, 0);
    case 'year':
      return new Date(year, 11, 31);
  }
}

/**
 * Retorna as chaves de dia 'YYYY-MM-DD' da janela CORRENTE do período que
 * contém `refDate`, em ordem crescente. Função pura; usa apenas partes locais
 * da data e reaproveita {@link startOfWeekSunday} e {@link eachDayInRange}.
 *
 * Convenção das janelas:
 * - `'week'`: 7 dias, de domingo a sábado (estilo GitHub), cobrindo refDate.
 * - `'month'`: do dia 01 ao último dia do mês de refDate (fevereiro resolve
 *   28/29 dias automaticamente via {@link periodEnd}).
 * - `'year'`: de 'AAAA-01-01' a 'AAAA-12-31' (365 ou 366 chaves).
 */
export function dayKeysForPeriod(period: PeriodKind, refDate: Date): string[] {
  return eachDayInRange(periodStart(period, refDate), periodEnd(period, refDate));
}

/**
 * Retorna o `endKey` ('YYYY-MM-DD') que o Heatmap deve usar para a janela do
 * período que contém `refDate`. É o último dia da janela, mas NUNCA no futuro:
 * quando a janela corrente termina depois de `refDate` (ex.: estamos no meio do
 * mês ou do ano), o fim é limitado a `refDate`. Função pura; apenas partes
 * locais da data.
 *
 * Como `refDate` costuma ser "hoje", isso evita pintar células de dias futuros.
 */
export function heatmapEndKeyForPeriod(
  period: PeriodKind,
  refDate: Date,
): string {
  const endKey = toDayKey(periodEnd(period, refDate));
  const refKey = toDayKey(refDate);
  return endKey <= refKey ? endKey : refKey;
}

/**
 * Retorna o número de colunas-semana que o Heatmap precisa para cobrir a janela
 * do período que contém `refDate`, no layout de contribuições do GitHub (uma
 * coluna = uma semana de domingo a sábado). Função pura; apenas partes locais.
 *
 * O total é contado pelas semanas de calendário (âncoras de domingo) que vão de
 * `startOfWeekSunday(primeiroDia)` até `startOfWeekSunday(ultimoDiaLimitado)`,
 * inclusive, onde `ultimoDiaLimitado` é {@link heatmapEndKeyForPeriod} (nunca no
 * futuro). Valores típicos: semana => 1, mês => 4 a 6, ano => até 53.
 */
export function heatmapWeeksForPeriod(
  period: PeriodKind,
  refDate: Date,
): number {
  const firstWeekStart = startOfWeekSunday(periodStart(period, refDate));
  const lastWeekStart = startOfWeekSunday(
    parseDayKey(heatmapEndKeyForPeriod(period, refDate)),
  );
  // Conta as âncoras de domingo de firstWeekStart até lastWeekStart, inclusive,
  // avançando de 7 em 7 dias. Math.max(count, 1) garante ao menos uma coluna
  // mesmo em janelas degeneradas (fim antes do início).
  const lastKey = toDayKey(lastWeekStart);
  let count = 0;
  let cursor = firstWeekStart;
  while (toDayKey(cursor) <= lastKey) {
    count += 1;
    cursor = addDays(cursor, 7);
  }
  return Math.max(count, 1);
}
