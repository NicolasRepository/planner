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
 * - `'year'`: depende da função que consome o período (ver abaixo).
 *
 * Atenção à divergência proposital do `'year'` entre as duas famílias de
 * helpers:
 * - {@link dayKeysForPeriod} / {@link periodStart} / {@link periodEnd} usam o
 *   ANO CIVIL (1º de janeiro a 31 de dezembro). Essas funções descrevem a janela
 *   do calendário do ano e são usadas apenas em contextos que querem o ano civil.
 * - {@link heatmapWeeksForPeriod} / {@link heatmapEndKeyForPeriod} usam a VISÃO
 *   ANUAL MÓVEL estilo GitHub: ~53 semanas terminando em hoje (os últimos ~12
 *   meses). O heatmap e o resumo do período derivam sua janela dessas duas
 *   funções, então o `'year'` exibido é sempre a visão cheia dos últimos 12
 *   meses, inclusive no começo do ano civil.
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
 * Número fixo de colunas-semana da visão anual estilo GitHub.
 *
 * O gráfico de contribuições do GitHub mostra sempre ~53 semanas terminando em
 * hoje (os últimos ~12 meses), independentemente do mês/dia em que o usuário
 * abre o app. Usamos esse valor para o período 'year' (janela MÓVEL), em vez de
 * "1º de janeiro até hoje" (janela CORRENTE do ano civil) — esta última deixava
 * o calendário quase vazio no começo do ano (no 1º de janeiro, ~1 coluna).
 */
const GITHUB_YEAR_WEEKS = 53;

/**
 * Retorna o `endKey` ('YYYY-MM-DD') que o Heatmap deve usar para a janela do
 * período que contém `refDate`. Função pura; apenas partes locais da data.
 *
 * Convenção por período:
 * - `'year'`: janela MÓVEL dos últimos ~12 meses (estilo GitHub). O fim é sempre
 *   hoje (`toDayKey(refDate)`), então a visão anual fica cheia em qualquer dia do
 *   ano (inclusive no 1º de janeiro).
 * - `'week'` / `'month'`: janela CORRENTE. É o último dia da janela, mas NUNCA no
 *   futuro: quando a janela corrente termina depois de `refDate` (ex.: estamos no
 *   meio do mês), o fim é limitado a `refDate`, evitando pintar dias futuros.
 *
 * Como `refDate` costuma ser "hoje", em todos os casos o fim nunca passa de hoje.
 */
export function heatmapEndKeyForPeriod(
  period: PeriodKind,
  refDate: Date,
): string {
  const refKey = toDayKey(refDate);
  if (period === 'year') {
    // Janela móvel: o fim é sempre hoje.
    return refKey;
  }
  const endKey = toDayKey(periodEnd(period, refDate));
  return endKey <= refKey ? endKey : refKey;
}

/**
 * Retorna o número de colunas-semana que o Heatmap precisa para cobrir a janela
 * do período que contém `refDate`, no layout de contribuições do GitHub (uma
 * coluna = uma semana de domingo a sábado). Função pura; apenas partes locais.
 *
 * Convenção por período:
 * - `'year'`: sempre {@link GITHUB_YEAR_WEEKS} (53) colunas — a visão anual móvel
 *   dos últimos ~12 meses terminando em hoje, como no gráfico do GitHub.
 * - `'week'` / `'month'`: conta as semanas de calendário (âncoras de domingo) que
 *   vão de `startOfWeekSunday(primeiroDia)` até `startOfWeekSunday(ultimoDiaLimitado)`,
 *   inclusive, onde `ultimoDiaLimitado` é {@link heatmapEndKeyForPeriod} (nunca no
 *   futuro). Valores típicos: semana => 1, mês => 4 a 6.
 */
export function heatmapWeeksForPeriod(
  period: PeriodKind,
  refDate: Date,
): number {
  if (period === 'year') {
    // Visão anual fixa (janela móvel estilo GitHub), independente do dia do ano.
    return GITHUB_YEAR_WEEKS;
  }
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
