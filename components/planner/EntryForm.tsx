'use client';

import * as React from 'react';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { toDayKey } from '@/lib/planner/date';
import type { Category, TimeEntry } from '@/lib/planner/types';

export interface EntryFormProps {
  categories: Category[];
  /** Chamado com os dados do lançamento (sem id; a persistência gera o id). */
  onSubmit: (entry: Omit<TimeEntry, 'id'>) => void | Promise<void>;
}

/**
 * Formulário de lançamento de horas ('use client'). Valida horas > 0 e
 * categoria selecionada; protege contra clique duplo e mostra confirmação de
 * sucesso. Não acessa o repositório diretamente.
 */
export function EntryForm({ categories, onSubmit }: EntryFormProps) {
  const [date, setDate] = React.useState(() => toDayKey(new Date()));
  const [categoryId, setCategoryId] = React.useState('');
  const [hours, setHours] = React.useState('');
  const [note, setNote] = React.useState('');

  const [errors, setErrors] = React.useState<{
    category?: string;
    hours?: string;
  }>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [success, setSuccess] = React.useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;

    const parsedHours = Number(hours.replace(',', '.'));
    const nextErrors: { category?: string; hours?: string } = {};
    if (!categoryId) {
      nextErrors.category = 'Selecione uma categoria.';
    }
    if (!hours.trim() || Number.isNaN(parsedHours) || parsedHours <= 0) {
      nextErrors.hours = 'Informe um número de horas maior que zero.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setSuccess(false);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        categoryId,
        date,
        hours: parsedHours,
        note: note.trim() ? note.trim() : undefined,
      });
      setSuccess(true);
      setHours('');
      setNote('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Registrar horas</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="entry-data">Data</Label>
              <Input
                id="entry-data"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="entry-categoria">Categoria</Label>
              <Select
                id="entry-categoria"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  if (errors.category)
                    setErrors((prev) => ({ ...prev, category: undefined }));
                }}
                aria-invalid={errors.category ? true : undefined}
                aria-describedby={
                  errors.category ? 'entry-categoria-erro' : undefined
                }
              >
                <option value="">Selecione…</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
              {errors.category && (
                <p
                  id="entry-categoria-erro"
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {errors.category}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="entry-horas">Horas</Label>
              <Input
                id="entry-horas"
                type="number"
                inputMode="decimal"
                step="0.25"
                min="0"
                value={hours}
                onChange={(e) => {
                  setHours(e.target.value);
                  if (errors.hours)
                    setErrors((prev) => ({ ...prev, hours: undefined }));
                }}
                placeholder="Ex.: 1.5"
                aria-invalid={errors.hours ? true : undefined}
                aria-describedby={errors.hours ? 'entry-horas-erro' : undefined}
              />
              {errors.hours && (
                <p
                  id="entry-horas-erro"
                  role="alert"
                  className="text-sm text-destructive"
                >
                  {errors.hours}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="entry-nota">Observação (opcional)</Label>
              <Input
                id="entry-nota"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="O que você fez?"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Salvando…' : 'Registrar'}
            </Button>
            {success && (
              <p role="status" className="text-sm text-muted-foreground">
                Lançamento registrado.
              </p>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
