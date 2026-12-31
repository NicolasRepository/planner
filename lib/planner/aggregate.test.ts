import { describe, it, expect } from 'vitest';
import {
  hoursByDay,
  totalHours,
  hoursByCategoryForDay,
  intensityLevel,
} from '@/lib/planner/aggregate';
import type { TimeEntry } from '@/lib/planner/types';

const entries: TimeEntry[] = [
  { id: '1', categoryId: 'estudos', date: '2024-06-01', hours: 2 },
  { id: '2', categoryId: 'estudos', date: '2024-06-01', hours: 1.5 },
  { id: '3', categoryId: 'projeto', date: '2024-06-01', hours: 3 },
  { id: '4', categoryId: 'estudos', date: '2024-06-02', hours: 4 },
];

describe('hoursByDay', () => {
  it('soma as horas por dia', () => {
    expect(hoursByDay(entries)).toEqual({
      '2024-06-01': 6.5,
      '2024-06-02': 4,
    });
  });

  it('filtra por categoria quando informada', () => {
    expect(hoursByDay(entries, { categoryId: 'estudos' })).toEqual({
      '2024-06-01': 3.5,
      '2024-06-02': 4,
    });
  });

  it('retorna objeto vazio para lista vazia', () => {
    expect(hoursByDay([])).toEqual({});
  });
});

describe('totalHours', () => {
  it('soma o total geral', () => {
    expect(totalHours(entries)).toBe(10.5);
  });

  it('soma o total de uma categoria', () => {
    expect(totalHours(entries, { categoryId: 'projeto' })).toBe(3);
  });

  it('retorna 0 para lista vazia', () => {
    expect(totalHours([])).toBe(0);
  });
});

describe('hoursByCategoryForDay', () => {
  it('soma as horas por categoria em um dia', () => {
    expect(hoursByCategoryForDay(entries, '2024-06-01')).toEqual({
      estudos: 3.5,
      projeto: 3,
    });
  });

  it('retorna objeto vazio quando não há lançamentos no dia', () => {
    expect(hoursByCategoryForDay(entries, '2024-12-25')).toEqual({});
  });
});

describe('intensityLevel', () => {
  it('retorna 0 quando não há horas', () => {
    expect(intensityLevel(0, 8)).toBe(0);
  });

  it('não lança e retorna 0 quando max <= 0', () => {
    expect(intensityLevel(5, 0)).toBe(0);
    expect(intensityLevel(5, -2)).toBe(0);
    expect(intensityLevel(0, 0)).toBe(0);
  });

  it('distribui em quartis de max', () => {
    expect(intensityLevel(2, 8)).toBe(1); // 25%
    expect(intensityLevel(4, 8)).toBe(2); // 50%
    expect(intensityLevel(6, 8)).toBe(3); // 75%
    expect(intensityLevel(8, 8)).toBe(4); // 100%
  });

  it('satura em 4 quando as horas excedem o max', () => {
    expect(intensityLevel(12, 8)).toBe(4);
  });
});
