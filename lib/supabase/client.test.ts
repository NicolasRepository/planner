import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { hasSupabaseEnv } from '@/lib/supabase/client';

// Testa somente o predicado puro hasSupabaseEnv(), alternando as variáveis de
// ambiente. Não cria o cliente real (não depende de @supabase/supabase-js em
// runtime nem de rede).

describe('hasSupabaseEnv', () => {
  // Preserva e restaura as variáveis para não vazar estado entre testes.
  const urlAntes = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const keyAntes = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  });

  afterEach(() => {
    if (urlAntes === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = urlAntes;
    if (keyAntes === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = keyAntes;
  });

  it('retorna true quando ambas as variáveis estão presentes e não-vazias', () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://exemplo.supabase.co';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'chave-anon-de-teste';
    expect(hasSupabaseEnv()).toBe(true);
  });

  it('retorna false quando falta a URL', () => {
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'chave-anon-de-teste';
    expect(hasSupabaseEnv()).toBe(false);
  });

  it('retorna false quando falta a chave anon', () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://exemplo.supabase.co';
    expect(hasSupabaseEnv()).toBe(false);
  });

  it('retorna false quando ambas estão ausentes', () => {
    expect(hasSupabaseEnv()).toBe(false);
  });

  it('trata valores só com espaços em branco como ausentes', () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = '   ';
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = '\t ';
    expect(hasSupabaseEnv()).toBe(false);
  });
});
