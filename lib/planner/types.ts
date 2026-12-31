// Tipos de domínio do planner (camada independente de UI).
//
// Identificadores em inglês amigável; textos de usuário ficam na UI, em pt-BR.

/**
 * Chaves de cor da paleta fixa do planner. São mapeadas para variáveis CSS na
 * camada de UI (não aqui), para manter este módulo livre de dependências de
 * estilo.
 */
export const COLOR_KEYS = [
  'blue',
  'green',
  'orange',
  'purple',
  'red',
  'teal',
] as const;

/** Uma cor válida da paleta do planner. */
export type PaletteColor = (typeof COLOR_KEYS)[number];

/** Categoria de atividade (ex.: "Estudos", "Projeto pessoal"). */
export interface Category {
  id: string;
  name: string;
  /** Chave de cor da paleta ({@link COLOR_KEYS}). */
  color: PaletteColor;
}

/**
 * Registro de horas em um dia para uma categoria.
 *
 * `date` é uma chave de dia local no formato ISO 'YYYY-MM-DD' (ver
 * `toDayKey` em `date.ts`), nunca um timestamp UTC, para evitar erros de fuso.
 */
export interface TimeEntry {
  id: string;
  categoryId: string;
  /** Dia local no formato 'YYYY-MM-DD'. */
  date: string;
  hours: number;
  note?: string;
}

/** Estado completo persistido do planner. */
export interface PlannerState {
  categories: Category[];
  entries: TimeEntry[];
}
