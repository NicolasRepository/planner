import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock do módulo do cliente Supabase: controla hasSupabaseEnv() e evita que
// getSupabaseBrowserClient() crie um cliente real (não precisamos de rede nem
// do pacote @supabase/supabase-js aqui).
vi.mock('@/lib/supabase/client', () => ({
  hasSupabaseEnv: vi.fn(),
  getSupabaseBrowserClient: vi.fn(() => ({}) as unknown),
}));

import { createPlannerRepository } from '@/lib/planner/create-repository';
import { AsyncLocalStoragePlannerRepository } from '@/lib/planner/repository';
import { SupabasePlannerRepository } from '@/lib/planner/supabase-repository';
import { hasSupabaseEnv } from '@/lib/supabase/client';

const hasSupabaseEnvMock = vi.mocked(hasSupabaseEnv);

describe('createPlannerRepository', () => {
  beforeEach(() => {
    hasSupabaseEnvMock.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('devolve o repositório do Supabase quando as variáveis estão presentes', () => {
    hasSupabaseEnvMock.mockReturnValue(true);
    const repo = createPlannerRepository();
    expect(repo).toBeInstanceOf(SupabasePlannerRepository);
  });

  it('devolve o repositório de localStorage quando as variáveis estão ausentes', () => {
    hasSupabaseEnvMock.mockReturnValue(false);
    const repo = createPlannerRepository();
    expect(repo).toBeInstanceOf(AsyncLocalStoragePlannerRepository);
  });
});
