import * as React from 'react';

import {
  hoursByCategoryForDay,
  hoursByDay,
  intensityLevel,
  maxHoursInRange,
} from '@/lib/planner/aggregate';
import { buildHeatmapWeeks, parseDayKey, toDayKey } from '@/lib/planner/date';
import { intensityClass } from '@/lib/planner/palette';
import type { Category, PaletteColor, TimeEntry } from '@/lib/planner/types';
import { cn } from '@/lib/utils';

export interface HeatmapProps {
  /** Lançamentos a exibir (já na visão desejada; o filtro aplica-se via categoryId). */
  entries: TimeEntry[];
  /** Todas as categorias, usadas para o detalhamento no tooltip quando sem filtro. */
  categories: Category[];
  /** Chave de dia 'YYYY-MM-DD' da última coluna. Padrão: hoje. */
  endKey?: string;
  /** Número de colunas-semana a renderizar. Padrão: 53 (um ano). */
  weeks?: number;
  /** Categoria selecionada; quando informada, o heatmap usa a cor dela. */
  categoryId?: string | null;
}

const MESES_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

// Rótulos dos dias da semana (domingo..sábado); visualmente mostramos só
// Seg/Qua/Sex, mas o nome completo vai no cabeçalho de linha para a AT.
const WEEKDAY_LABELS = ['', 'Seg', '', 'Qua', '', 'Sex', ''];
const WEEKDAY_NAMES = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

/** Formata horas para exibição em pt-BR (até 2 casas, sem zeros à toa). */
function formatHoras(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  return rounded.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

/** Formata uma chave de dia 'YYYY-MM-DD' para 'dd/mm/aaaa'. */
function formatData(dayKey: string): string {
  const [year, month, day] = dayKey.split('-');
  return `${day}/${month}/${year}`;
}

/**
 * Heatmap no estilo do gráfico de contribuições do GitHub. É puramente
 * presentacional: recebe dados por props e não acessa repositório/localStorage.
 */
export function Heatmap({
  entries,
  categories,
  endKey,
  weeks = 53,
  categoryId = null,
}: HeatmapProps) {
  const effectiveEndKey = endKey ?? toDayKey(new Date());

  const columns = React.useMemo(
    () => buildHeatmapWeeks(effectiveEndKey, weeks),
    [effectiveEndKey, weeks]
  );

  const byDay = React.useMemo(
    () =>
      hoursByDay(entries, categoryId ? { categoryId } : undefined),
    [entries, categoryId]
  );

  // Chaves de dia efetivamente renderizadas (ignora as posições de preenchimento '').
  const visibleDayKeys = React.useMemo(() => {
    const keys = new Set<string>();
    for (const column of columns) {
      for (const dayKey of column) {
        if (dayKey !== '') keys.add(dayKey);
      }
    }
    return keys;
  }, [columns]);

  // Referência da escala de intensidade: o maior total diário DENTRO da janela
  // renderizada. Assim, lançamentos fora da janela não achatam as cores visíveis.
  const max = React.useMemo(
    () =>
      maxHoursInRange(
        entries,
        visibleDayKeys,
        categoryId ? { categoryId } : undefined
      ),
    [entries, visibleDayKeys, categoryId]
  );

  const color: PaletteColor | null = React.useMemo(() => {
    if (!categoryId) return null;
    return categories.find((c) => c.id === categoryId)?.color ?? null;
  }, [categoryId, categories]);

  const categoryNameById = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of categories) map[c.id] = c.name;
    return map;
  }, [categories]);

  // Mapa id -> cor da paleta, usado na visão "Todas" (sem filtro) para colorir
  // cada célula pela cor da categoria DOMINANTE do dia.
  const categoryColorById = React.useMemo(() => {
    const map: Record<string, PaletteColor> = {};
    for (const c of categories) map[c.id] = c.color;
    return map;
  }, [categories]);

  // Dia de hoje, para realçar a célula correspondente com um contorno distinto.
  const todayKey = React.useMemo(() => toDayKey(new Date()), []);

  /**
   * Índice dia -> categoria dominante, pré-agregado UMA vez por mudança de
   * `entries` (em vez de varrer todas as entries por célula no render). Fazemos
   * uma única passada por `entries` acumulando horas-por-dia-por-categoria num
   * `Map` (que preserva a ordem de inserção das chaves), e derivamos a dominante
   * com comparação estritamente maior — replicando EXATAMENTE o critério de
   * `dominantCategoryForDay`: em caso de empate vence a primeira categoria na
   * ordem em que aparece nas entries daquele dia. Dias sem horas não entram no
   * mapa, então a leitura devolve `undefined` (tratado como "sem dominante").
   */
  const dominantByDay = React.useMemo(() => {
    const hoursByDayByCategory = new Map<string, Map<string, number>>();
    for (const entry of entries) {
      let byCategory = hoursByDayByCategory.get(entry.date);
      if (!byCategory) {
        byCategory = new Map<string, number>();
        hoursByDayByCategory.set(entry.date, byCategory);
      }
      byCategory.set(
        entry.categoryId,
        (byCategory.get(entry.categoryId) ?? 0) + entry.hours
      );
    }

    const dominant = new Map<string, string>();
    for (const [dayKey, byCategory] of hoursByDayByCategory) {
      let dominantId: string | null = null;
      let maxHours = -Infinity;
      for (const [catId, hours] of byCategory) {
        // Estritamente maior preserva a primeira categoria em caso de empate.
        if (hours > maxHours) {
          maxHours = hours;
          dominantId = catId;
        }
      }
      if (dominantId !== null) dominant.set(dayKey, dominantId);
    }
    return dominant;
  }, [entries]);

  /**
   * Cor a usar na célula de `dayKey`:
   * - com filtro de categoria: sempre a cor da categoria filtrada;
   * - sem filtro: a cor da categoria dominante do dia (mais horas), lida do
   *   índice pré-agregado `dominantByDay`; quando o dia não tem categoria
   *   dominante resolvível (sem horas, ou categoria que não existe mais em
   *   `categories`), cai na escala neutra (null).
   */
  function cellColorFor(dayKey: string): PaletteColor | null {
    if (categoryId) return color;
    const dominant = dominantByDay.get(dayKey);
    return dominant ? categoryColorById[dominant] ?? null : null;
  }

  // Rótulos de mês: para cada coluna, se o mês da primeira semana mudou em
  // relação à coluna anterior, mostramos o nome do mês acima dela.
  const monthLabels = React.useMemo(() => {
    const labels: string[] = [];
    let lastMonth = -1;
    for (const column of columns) {
      const firstDay = column.find((k) => k !== '');
      if (!firstDay) {
        labels.push('');
        continue;
      }
      const month = parseDayKey(firstDay).getMonth();
      if (month !== lastMonth) {
        labels.push(MESES_PT[month]);
        lastMonth = month;
      } else {
        labels.push('');
      }
    }
    return labels;
  }, [columns]);

  function tooltipFor(dayKey: string): string {
    if (dayKey === '') return '';
    const total = byDay[dayKey] ?? 0;
    const dataFmt = formatData(dayKey);
    if (total <= 0) {
      return `${dataFmt}: sem horas registradas`;
    }
    const base = `${dataFmt}: ${formatHoras(total)}h`;
    // Sem filtro, detalhamos por categoria.
    if (!categoryId) {
      const breakdown = hoursByCategoryForDay(entries, dayKey);
      const parts = Object.entries(breakdown).map(
        ([catId, h]) =>
          `${categoryNameById[catId] ?? 'Sem categoria'}: ${formatHoras(h)}h`
      );
      if (parts.length) return `${base} (${parts.join(', ')})`;
    }
    return base;
  }

  return (
    <div className="w-full overflow-x-auto">
      <div>
        {/* Rótulos de mês no topo (alinhados às colunas-semana, após o
            espaço reservado aos rótulos de dia da semana). A largura de cada
            rótulo (w-4 = 16px) e o gap (gap-1 = 4px) acompanham o tamanho das
            células; o padding-left reserva a largura do cabeçalho de dia
            (1.75rem) mais um gap (4px) para alinhar à primeira coluna-semana. */}
        <div className="mb-1 flex gap-1 pl-[calc(1.75rem+4px)]">
          {monthLabels.map((label, i) => (
            <div
              key={i}
              aria-hidden="true"
              className="w-4 text-[10px] text-muted-foreground"
            >
              {label}
            </div>
          ))}
        </div>

        {/* Grade: cada linha é um dia da semana (domingo..sábado) e cada
            coluna dentro da linha é uma semana. A estrutura ARIA segue o
            layout visual: role=row por dia da semana, role=rowheader com o
            nome do dia e role=gridcell por semana. */}
        <div
          role="grid"
          aria-label="Mapa de horas trabalhadas por dia"
          className="flex flex-col gap-1"
        >
          {WEEKDAY_NAMES.map((weekdayName, rowIndex) => (
            <div key={rowIndex} role="row" className="flex items-center gap-1">
              <div
                role="rowheader"
                aria-label={weekdayName}
                className="flex h-4 w-[1.75rem] items-center pr-1 text-[10px] leading-none text-muted-foreground"
              >
                <span aria-hidden="true">{WEEKDAY_LABELS[rowIndex]}</span>
              </div>
              {columns.map((column, colIndex) => {
                const dayKey = column[rowIndex];
                if (dayKey === '') {
                  // Célula de preenchimento (fora do intervalo): fica fora da
                  // semântica de grade (sem role=gridcell) e escondida da AT.
                  return (
                    <div
                      key={colIndex}
                      aria-hidden="true"
                      className="h-4 w-4 rounded-[2px]"
                    />
                  );
                }
                const hours = byDay[dayKey] ?? 0;
                const level = intensityLevel(hours, max);
                const label = tooltipFor(dayKey);
                // Sem filtro, cada dia recebe a cor da sua categoria dominante;
                // com filtro, a cor da categoria filtrada. O nível continua
                // vindo do total do dia (intensityLevel).
                const cellColor = cellColorFor(dayKey);
                const isToday = dayKey === todayKey;
                return (
                  <div
                    key={colIndex}
                    role="gridcell"
                    data-level={level}
                    data-day={dayKey}
                    title={label}
                    aria-label={label}
                    className={cn(
                      // Anel visível para separar os dias uns dos outros.
                      'h-4 w-4 rounded-[2px] ring-1 ring-inset ring-black/10 dark:ring-white/10',
                      intensityClass(cellColor, level),
                      // Realce do dia de HOJE: contorno espesso na cor de
                      // destaque, sem alterar o fundo da intensidade.
                      isToday && 'ring-2 ring-ring'
                    )}
                  />
                );
              })}
            </div>
          ))}
        </div>

        {/* Legenda de intensidade no estilo do gráfico de contribuições do
            GitHub: "Menos" -> 5 swatches (nível 0..4) -> "Mais". Os swatches
            são decorativos (aria-hidden); um rótulo textual pt-BR descreve a
            escala para a AT. Usa a cor corrente: a da categoria filtrada quando
            há filtro; caso contrário a escala neutra.

            DECISÃO INTENCIONAL (não é bug): sem filtro, a legenda usa a escala
            neutra (emerald), mesmo que as células apareçam coloridas pela
            categoria DOMINANTE de cada dia. A legenda comunica a ESCALA de
            intensidade ("menos -> mais" horas por dia), e não a cor de uma
            atividade específica; sem filtro não existe uma única cor
            representativa (cada dia pode ter uma dominante diferente), então a
            neutra é a escolha correta para ilustrar só a intensidade. */}
        <div
          className="mt-3 flex items-center gap-1 pl-[calc(1.75rem+4px)] text-[10px] text-muted-foreground"
          role="img"
          aria-label="Escala de intensidade: de menos para mais horas por dia"
        >
          <span aria-hidden="true">Menos</span>
          <div className="flex items-center gap-1" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((level) => (
              <div
                key={level}
                className={cn(
                  'h-4 w-4 rounded-[2px] ring-1 ring-inset ring-black/10 dark:ring-white/10',
                  intensityClass(color, level as 0 | 1 | 2 | 3 | 4)
                )}
              />
            ))}
          </div>
          <span aria-hidden="true">Mais</span>
        </div>
      </div>
    </div>
  );
}
