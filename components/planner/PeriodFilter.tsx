'use client';

import * as React from 'react';

import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import type { PeriodKind } from '@/lib/planner/date';

export interface PeriodFilterProps {
  /** Período selecionado: semana, mês ou ano. */
  value: PeriodKind;
  /** Chamado com o novo período escolhido. */
  onChange: (period: PeriodKind) => void;
}

/**
 * Filtro de período ('use client'): seleciona a janela temporal considerada
 * pelo heatmap e pelo resumo (Semana / Mês / Ano, sempre a janela corrente
 * terminando em hoje). Apresentacional: espelha o {@link ActivityFilter} e usa
 * um <select> nativo acessível, sem acesso a repositório/estado global.
 */
export function PeriodFilter({ value, onChange }: PeriodFilterProps) {
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="filtro-periodo" className="shrink-0">
        Período
      </Label>
      <Select
        id="filtro-periodo"
        value={value}
        onChange={(e) => {
          onChange(e.target.value as PeriodKind);
        }}
        className="sm:w-56"
      >
        <option value="week">Semana</option>
        <option value="month">Mês</option>
        <option value="year">Ano</option>
      </Select>
    </div>
  );
}
