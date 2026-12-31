// Mapeamento das chaves de cor da paleta (PaletteColor) para classes Tailwind.
//
// Este módulo é a ponte entre o domínio (livre de estilo, ver types.ts) e a
// camada visual. Cada cor da paleta tem:
//   - uma classe de "swatch" (fundo sólido) para legendas/seletores;
//   - uma escala de 5 níveis de intensidade (0..4) para as células do heatmap,
//     no estilo do gráfico de contribuições do GitHub.
//
// As classes são literais estáticas (não interpoladas) para que o scanner de
// conteúdo do Tailwind as detecte e gere o CSS correspondente.

import type { IntensityLevel } from '@/lib/planner/aggregate';
import type { PaletteColor } from '@/lib/planner/types';

/** Classe de fundo sólido para o swatch/legenda de cada cor. */
const SWATCH: Record<PaletteColor, string> = {
  blue: 'bg-blue-500',
  green: 'bg-green-500',
  orange: 'bg-orange-500',
  purple: 'bg-purple-500',
  red: 'bg-red-500',
  teal: 'bg-teal-500',
};

/**
 * Escala de intensidade (0..4) por cor. O nível 0 é um cinza neutro (dia sem
 * horas), e os níveis 1..4 vão do tom claro ao forte da cor, legível em tema
 * claro e escuro.
 */
const INTENSITY: Record<PaletteColor, [string, string, string, string, string]> =
  {
    blue: [
      'bg-muted',
      'bg-blue-200 dark:bg-blue-900',
      'bg-blue-300 dark:bg-blue-700',
      'bg-blue-400 dark:bg-blue-600',
      'bg-blue-600 dark:bg-blue-400',
    ],
    green: [
      'bg-muted',
      'bg-green-200 dark:bg-green-900',
      'bg-green-300 dark:bg-green-700',
      'bg-green-400 dark:bg-green-600',
      'bg-green-600 dark:bg-green-400',
    ],
    orange: [
      'bg-muted',
      'bg-orange-200 dark:bg-orange-900',
      'bg-orange-300 dark:bg-orange-700',
      'bg-orange-400 dark:bg-orange-600',
      'bg-orange-600 dark:bg-orange-400',
    ],
    purple: [
      'bg-muted',
      'bg-purple-200 dark:bg-purple-900',
      'bg-purple-300 dark:bg-purple-700',
      'bg-purple-400 dark:bg-purple-600',
      'bg-purple-600 dark:bg-purple-400',
    ],
    red: [
      'bg-muted',
      'bg-red-200 dark:bg-red-900',
      'bg-red-300 dark:bg-red-700',
      'bg-red-400 dark:bg-red-600',
      'bg-red-600 dark:bg-red-400',
    ],
    teal: [
      'bg-muted',
      'bg-teal-200 dark:bg-teal-900',
      'bg-teal-300 dark:bg-teal-700',
      'bg-teal-400 dark:bg-teal-600',
      'bg-teal-600 dark:bg-teal-400',
    ],
  };

/**
 * Cor neutra usada no heatmap quando não há filtro de categoria (visão
 * combinada de todas as atividades). Segue a estética "verde GitHub".
 */
const NEUTRAL_INTENSITY: [string, string, string, string, string] = [
  'bg-muted',
  'bg-emerald-200 dark:bg-emerald-900',
  'bg-emerald-300 dark:bg-emerald-700',
  'bg-emerald-400 dark:bg-emerald-600',
  'bg-emerald-600 dark:bg-emerald-400',
];

/** Classe de fundo sólido do swatch de uma cor da paleta. */
export function swatchClass(color: PaletteColor): string {
  return SWATCH[color];
}

/**
 * Classe de fundo para uma célula do heatmap, dada a cor e o nível de
 * intensidade (0..4). Quando `color` é null, usa a escala neutra (visão sem
 * filtro).
 */
export function intensityClass(
  color: PaletteColor | null,
  level: IntensityLevel
): string {
  const scale = color ? INTENSITY[color] : NEUTRAL_INTENSITY;
  return scale[level];
}
