'use client';

import * as React from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';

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
import { swatchClass } from '@/lib/planner/palette';
import { COLOR_KEYS, type Category, type PaletteColor } from '@/lib/planner/types';
import { cn } from '@/lib/utils';

export interface CategoryManagerProps {
  categories: Category[];
  onAdd: (name: string, color: PaletteColor) => void;
  onRename: (id: string, name: string) => void;
  onRemove: (id: string) => void;
}

const COLOR_NAMES_PT: Record<PaletteColor, string> = {
  blue: 'Azul',
  green: 'Verde',
  orange: 'Laranja',
  purple: 'Roxo',
  red: 'Vermelho',
  teal: 'Turquesa',
};

/**
 * Gerenciador de categorias ('use client'): adiciona, renomeia inline e remove
 * com confirmação. Não fala com o repositório; recebe callbacks por props.
 */
export function CategoryManager({
  categories,
  onAdd,
  onRename,
  onRemove,
}: CategoryManagerProps) {
  const [newName, setNewName] = React.useState('');
  const [newColor, setNewColor] = React.useState<PaletteColor>(COLOR_KEYS[0]);
  const [addError, setAddError] = React.useState<string | null>(null);

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingName, setEditingName] = React.useState('');
  const [editError, setEditError] = React.useState<string | null>(null);

  const [confirmingId, setConfirmingId] = React.useState<string | null>(null);

  function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    const name = newName.trim();
    if (!name) {
      setAddError('Informe um nome para a categoria.');
      return;
    }
    onAdd(name, newColor);
    setNewName('');
    setNewColor(COLOR_KEYS[0]);
    setAddError(null);
  }

  function startEdit(category: Category) {
    setEditingId(category.id);
    setEditingName(category.name);
    setEditError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditingName('');
    setEditError(null);
  }

  function saveEdit(id: string) {
    const name = editingName.trim();
    if (!name) {
      setEditError('O nome não pode ficar vazio.');
      return;
    }
    onRename(id, name);
    cancelEdit();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Categorias</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Formulário de adição */}
        <form onSubmit={handleAdd} className="space-y-3" noValidate>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="nova-categoria-nome">Nome da categoria</Label>
              <Input
                id="nova-categoria-nome"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (addError) setAddError(null);
                }}
                placeholder="Ex.: Estudos"
                aria-invalid={addError ? true : undefined}
                aria-describedby={addError ? 'nova-categoria-erro' : undefined}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nova-categoria-cor">Cor</Label>
              <Select
                id="nova-categoria-cor"
                value={newColor}
                onChange={(e) => setNewColor(e.target.value as PaletteColor)}
                className="sm:w-36"
              >
                {COLOR_KEYS.map((color) => (
                  <option key={color} value={color}>
                    {COLOR_NAMES_PT[color]}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit">Adicionar</Button>
          </div>
          {addError && (
            <p
              id="nova-categoria-erro"
              role="alert"
              className="text-sm text-destructive"
            >
              {addError}
            </p>
          )}
        </form>

        {/* Lista de categorias */}
        {categories.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma categoria cadastrada ainda.
          </p>
        ) : (
          <ul className="space-y-2">
            {categories.map((category) => {
              const isEditing = editingId === category.id;
              const isConfirming = confirmingId === category.id;
              return (
                <li
                  key={category.id}
                  className="flex flex-wrap items-center gap-2 rounded-md border p-2"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'h-4 w-4 shrink-0 rounded-full',
                      swatchClass(category.color)
                    )}
                  />
                  {isEditing ? (
                    <>
                      <Input
                        aria-label="Novo nome da categoria"
                        value={editingName}
                        onChange={(e) => {
                          setEditingName(e.target.value);
                          if (editError) setEditError(null);
                        }}
                        className="h-9 flex-1"
                        aria-invalid={editError ? true : undefined}
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Salvar"
                        onClick={() => saveEdit(category.id)}
                      >
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Cancelar edição"
                        onClick={cancelEdit}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                      {editError && (
                        <p
                          role="alert"
                          className="w-full text-sm text-destructive"
                        >
                          {editError}
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="flex-1 text-sm">{category.name}</span>
                      {isConfirming ? (
                        <>
                          <span className="text-sm text-muted-foreground">
                            Excluir? Os lançamentos também serão removidos.
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              onRemove(category.id);
                              setConfirmingId(null);
                            }}
                          >
                            Confirmar exclusão
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setConfirmingId(null)}
                          >
                            Cancelar
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={`Renomear ${category.name}`}
                            onClick={() => startEdit(category)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={`Excluir ${category.name}`}
                            onClick={() => setConfirmingId(category.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
