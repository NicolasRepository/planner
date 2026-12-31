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
