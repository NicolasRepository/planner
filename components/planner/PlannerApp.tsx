'use client';

import * as React from 'react';

import { ActivityFilter } from '@/components/planner/ActivityFilter';
import { CategoryManager } from '@/components/planner/CategoryManager';
import { EntryForm } from '@/components/planner/EntryForm';
import { Heatmap } from '@/components/planner/Heatmap';
import { Summary } from '@/components/planner/Summary';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { buildHeatmapWeeks, toDayKey } from '@/lib/planner/date';
import { createPlannerRepository } from '@/lib/planner/create-repository';
import {
  type AsyncPlannerRepository,
  addCategory,
  createDefaultState,
  removeCategory,
  renameCategory,
  upsertEntry,
} from '@/lib/planner/repository';
import type { PaletteColor, PlannerState, TimeEntry } from '@/lib/planner/types';

export interface PlannerAppProps {
  /**
   * Repositório de persistência (assíncrono). Injetável para testes; por padrão
   * é escolhido por {@link createPlannerRepository} conforme o ambiente
   * (Supabase quando configurado, senão localStorage). A UI nunca fala direto
   * com o storage, só com esta interface.
   */
  repository?: AsyncPlannerRepository;
  /** Número de colunas-semana do heatmap. Padrão: 53 (um ano). */
  weeks?: number;
}

/**
 * Container client-side do planner. Carrega o estado do repositório após a
 * montagem (evitando divergência de hidratação no SSR), mantém
 * { categories, entries, filterCategoryId } em estado React, persiste a cada
 * mudança e conecta todos os callbacks às funções imutáveis do repositório.
 *
 * Os componentes filhos são apresentacionais: recebem dados e callbacks por
 * props e não acessam o repositório.
 */
export function PlannerApp({ repository, weeks = 53 }: PlannerAppProps) {
  // Instância estável do repositório padrão quando nenhum é injetado.
  const repoRef = React.useRef<AsyncPlannerRepository | null>(repository ?? null);
  if (repoRef.current === null) {
    repoRef.current = createPlannerRepository();
  }
  // Mantém o repositório sincronizado quando a prop muda (ex.: em testes).
  React.useEffect(() => {
    if (repository) repoRef.current = repository;
  }, [repository]);

  const [mounted, setMounted] = React.useState(false);
  const [state, setState] = React.useState<PlannerState>(() =>
    createDefaultState(),
  );
  const [filterCategoryId, setFilterCategoryId] = React.useState<string | null>(
    null,
  );

  // Carrega do repositório apenas no cliente, após a primeira montagem, para
  // que o HTML do servidor e o da primeira renderização do cliente coincidam.
  // O contrato é assíncrono (Supabase/localStorage), então aguardamos o load e
  // protegemos contra setState após desmontar com uma flag `cancelled`.
  React.useEffect(() => {
    let cancelled = false;
    const repo = repoRef.current;
    async function carregar() {
      if (repo) {
        const carregado = await repo.load();
        if (!cancelled) setState(carregado);
      }
      if (!cancelled) setMounted(true);
    }
    void carregar();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persiste a cada mudança de estado, mas só depois de montado (não queremos
  // sobrescrever o storage com o estado padrão antes de ter carregado). O save
  // é assíncrono: não bloqueamos a UI (fire-and-forget) e logamos eventuais
  // falhas. O repositório já não lança para a UI, mas o .catch é defesa extra.
  React.useEffect(() => {
    if (!mounted) return;
    void Promise.resolve(repoRef.current?.save(state)).catch((error) => {
      console.error('[PlannerApp] falha ao salvar o estado:', error);
    });
  }, [state, mounted]);

  // Se a categoria filtrada foi removida, volta para "Todas".
  React.useEffect(() => {
    if (
      filterCategoryId &&
      !state.categories.some((category) => category.id === filterCategoryId)
    ) {
      setFilterCategoryId(null);
    }
  }, [state.categories, filterCategoryId]);

  const endKey = React.useMemo(() => toDayKey(new Date()), []);

  // Janela renderizada pelo heatmap (as mesmas colunas/dias). Compartilhada com
  // o Summary para que o "Resumo do período" some exatamente o que o heatmap
  // mostra, sem lançamentos fora da janela.
  const windowDayKeys = React.useMemo(() => {
    const keys = new Set<string>();
    for (const column of buildHeatmapWeeks(endKey, weeks)) {
      for (const dayKey of column) {
        if (dayKey !== '') keys.add(dayKey);
      }
    }
    return keys;
  }, [endKey, weeks]);

  const handleAddCategory = React.useCallback(
    (name: string, color: PaletteColor) => {
      setState((prev) => addCategory(prev, name, color));
    },
    [],
  );

  const handleRenameCategory = React.useCallback((id: string, name: string) => {
    setState((prev) => renameCategory(prev, id, name));
  }, []);

  const handleRemoveCategory = React.useCallback((id: string) => {
    // removeCategory remove a categoria e, em cascata, seus lançamentos.
    setState((prev) => removeCategory(prev, id));
  }, []);

  const handleAddEntry = React.useCallback((entry: Omit<TimeEntry, 'id'>) => {
    setState((prev) => upsertEntry(prev, entry));
  }, []);

  // Enquanto não montou, mostra um esqueleto para evitar tela em branco e
  // divergência de hidratação (ver docs/prevencao-de-erros.md).
  if (!mounted) {
    return (
      <div
        aria-busy="true"
        aria-live="polite"
        className="space-y-6"
        data-testid="planner-skeleton"
      >
        <span className="sr-only">Carregando o planner…</span>
        <div className="h-40 w-full animate-pulse rounded-lg border bg-muted" />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-64 w-full animate-pulse rounded-lg border bg-muted" />
          <div className="h-64 w-full animate-pulse rounded-lg border bg-muted" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Atividade ao longo do tempo</CardTitle>
          <ActivityFilter
            categories={state.categories}
            selectedId={filterCategoryId}
            onChange={setFilterCategoryId}
          />
        </CardHeader>
        <CardContent>
          <Heatmap
            entries={state.entries}
            categories={state.categories}
            endKey={endKey}
            weeks={weeks}
            categoryId={filterCategoryId}
          />
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <EntryForm categories={state.categories} onSubmit={handleAddEntry} />
        <Summary
          entries={state.entries}
          categories={state.categories}
          dayKeys={windowDayKeys}
          categoryId={filterCategoryId}
        />
      </div>

      <CategoryManager
        categories={state.categories}
        onAdd={handleAddCategory}
        onRename={handleRenameCategory}
        onRemove={handleRemoveCategory}
      />
    </div>
  );
}
