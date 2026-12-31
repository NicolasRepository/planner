'use client';

import * as React from 'react';

import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import type { Category } from '@/lib/planner/types';

export interface ActivityFilterProps {
  categories: Category[];
  /** Categoria selecionada, ou null para "Todas". */
  selectedId: string | null;
  /** Chamado com o id da categoria, ou null quando "Todas". */
  onChange: (categoryId: string | null) => void;
}

const TODAS = '__todas__';

/**
 * Filtro de atividade ('use client'): seleciona uma categoria ou "Todas".
 * Usa um <select> nativo acessível.
 */
export function ActivityFilter({
  categories,
  selectedId,
  onChange,
}: ActivityFilterProps) {
  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="filtro-atividade" className="shrink-0">
        Atividade
      </Label>
      <Select
        id="filtro-atividade"
        value={selectedId ?? TODAS}
        onChange={(e) => {
          const value = e.target.value;
          onChange(value === TODAS ? null : value);
        }}
        className="sm:w-56"
      >
        <option value={TODAS}>Todas</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </Select>
    </div>
  );
}
