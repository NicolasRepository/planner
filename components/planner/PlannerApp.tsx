'use client';

import * as React from 'react';

import { ActivityFilter } from '@/components/planner/ActivityFilter';
import { CategoryManager } from '@/components/planner/CategoryManager';
import { EntryForm } from '@/components/planner/EntryForm';
import { Heatmap } from '@/components/planner/Heatmap';
import { PeriodFilter } from '@/components/planner/PeriodFilter';
import { Summary } from '@/components/planner/Summary';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  type PeriodKind,
  buildHeatmapWeeks,
  heatmapEndKeyForPeriod,
  heatmapWeeksForPeriod,
} from '@/lib/planner/date';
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
  /**
   * Número de colunas-semana do heatmap usado como FALLBACK de compatibilidade.
   * A janela real é derivada do período escolhido (ver `period`); esta prop só
   * entra em cena caso o cálculo do período degenere para 0 colunas. Padrão: 53
   * (um ano), que coincide com o período padrão 'year'.
   */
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
  // Só habilitamos a persistência depois de um load BEM-SUCEDIDO. Se o load
  // falhar (ex.: erro transitório do Supabase), a sessão fica somente-leitura:
  // não gravamos o estado padrão por cima dos dados reais (evita o fail-open
  // destrutivo descrito no review). Começa false e vira true apenas em sucesso.
  const [persistEnabled, setPersistEnabled] = React.useState(false);
  // Sinaliza (sem bloquear) que a leitura inicial do backend falhou.
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [filterCategoryId, setFilterCategoryId] = React.useState<string | null>(
    null,
  );
  // Período da janela exibida. Padrão 'year' reproduz a visão anual atual
  // (~53 semanas) sem regressão; 'week'/'month' restringem à janela corrente.
  const [period, setPeriod] = React.useState<PeriodKind>('year');

  // Carrega do repositório apenas no cliente, após a primeira montagem, para
  // que o HTML do servidor e o da primeira renderização do cliente coincidam.
  // O contrato é assíncrono (Supabase/localStorage), então aguardamos o load e
  // protegemos contra setState após desmontar com uma flag `cancelled`.
  React.useEffect(() => {
    let cancelled = false;
    const repo = repoRef.current;
    async function carregar() {
      if (repo) {
        const resultado = await repo.load();
        if (!cancelled) {
          // Só adotamos o estado como fonte da verdade e habilitamos a
          // gravação quando o load foi BEM-SUCEDIDO. Em falha, mostramos o
          // estado seguro que veio junto, marcamos a sessão como somente-leitura
          // e sinalizamos o erro — sem gravar nada por cima do backend.
          setState(resultado.state);
          if (resultado.ok) {
            setPersistEnabled(true);
          } else {
            setLoadFailed(true);
          }
        }
      } else {
        // Sem repositório injetado não há o que carregar; nada a persistir.
        if (!cancelled) setPersistEnabled(true);
      }
      if (!cancelled) setMounted(true);
    }
    void carregar();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persiste a cada mudança de estado, mas só depois de um load bem-sucedido
  // (persistEnabled). Isso garante que NUNCA sobrescrevemos o backend com o
  // estado padrão antes de ter lido os dados reais — nem no caminho feliz
  // (estado padrão pré-load) nem após um load que falhou (sessão somente-
  // leitura). O save é assíncrono (fire-and-forget) e logamos eventuais falhas;
  // o repositório do Supabase re-lança, então este .catch captura e sinaliza.
  React.useEffect(() => {
    if (!persistEnabled) return;
    void Promise.resolve(repoRef.current?.save(state)).catch((error) => {
      console.error('[PlannerApp] falha ao salvar o estado:', error);
      setLoadFailed(true);
    });
  }, [state, persistEnabled]);

  // Se a categoria filtrada foi removida, volta para "Todas".
  React.useEffect(() => {
    if (
      filterCategoryId &&
      !state.categories.some((category) => category.id === filterCategoryId)
    ) {
      setFilterCategoryId(null);
    }
  }, [state.categories, filterCategoryId]);

  // Janela derivada do período escolhido (FEAT-001). `endKey` nunca cai no
  // futuro (heatmapEndKeyForPeriod limita em hoje) e `weeksForPeriod` conta as
  // colunas-semana necessárias. O período 'year' reproduz a visão anual atual
  // (~53 semanas). A prop `weeks` fica como fallback de compatibilidade: é
  // usada apenas quando o cálculo do período degenera (0 colunas), o que não
  // deve acontecer porque heatmapWeeksForPeriod garante ao menos 1.
  const endKey = React.useMemo(
    () => heatmapEndKeyForPeriod(period, new Date()),
    [period],
  );
  const weeksForPeriod = React.useMemo(
    () => heatmapWeeksForPeriod(period, new Date()) || weeks,
    [period, weeks],
  );

  // Janela renderizada pelo heatmap (as mesmas colunas/dias). Compartilhada com
  // o Summary para que o "Resumo do período" some exatamente o que o heatmap
  // mostra, sem lançamentos fora da janela. Derivamos das MESMAS colunas de
  // buildHeatmapWeeks(endKey, weeksForPeriod) que alimentam o Heatmap, garantindo
  // concordância EXATA entre heatmap e resumo (inclusive as células vazias da
  // semana corrente, que ficam de fora por serem '').
  const windowDayKeys = React.useMemo(() => {
    const keys = new Set<string>();
    for (const column of buildHeatmapWeeks(endKey, weeksForPeriod)) {
      for (const dayKey of column) {
        if (dayKey !== '') keys.add(dayKey);
      }
    }
    return keys;
  }, [endKey, weeksForPeriod]);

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
      {loadFailed && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          Não foi possível sincronizar com o servidor. Suas alterações podem não
          estar sendo salvas. Recarregue a página para tentar novamente.
        </div>
      )}
      <Card>
        <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <CardTitle>Atividade ao longo do tempo</CardTitle>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <PeriodFilter value={period} onChange={setPeriod} />
            <ActivityFilter
              categories={state.categories}
              selectedId={filterCategoryId}
              onChange={setFilterCategoryId}
            />
          </div>
        </CardHeader>
        <CardContent>
          <Heatmap
            entries={state.entries}
            categories={state.categories}
            endKey={endKey}
            weeks={weeksForPeriod}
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
