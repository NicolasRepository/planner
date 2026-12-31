// Seleção automática do backend de persistência do planner.
//
// Decisão: se as variáveis de ambiente do Supabase estão presentes
// (NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY), usa o Supabase;
// caso contrário, cai no localStorage. Assim o desenvolvimento local e o
// ambiente offline funcionam sem configuração, e o deploy na Vercel usa o
// banco só definindo as variáveis no painel.
//
// A UI fala sempre com o contrato AsyncPlannerRepository, sem saber qual
// backend está por trás.

import {
  AsyncLocalStoragePlannerRepository,
  type AsyncPlannerRepository,
} from '@/lib/planner/repository';
import { SupabasePlannerRepository } from '@/lib/planner/supabase-repository';
import { hasSupabaseEnv } from '@/lib/supabase/client';

/**
 * Cria o repositório de persistência conforme o ambiente:
 * variáveis do Supabase presentes -> {@link SupabasePlannerRepository};
 * ausentes -> {@link AsyncLocalStoragePlannerRepository}.
 */
export function createPlannerRepository(): AsyncPlannerRepository {
  if (hasSupabaseEnv()) {
    return new SupabasePlannerRepository();
  }
  return new AsyncLocalStoragePlannerRepository();
}
