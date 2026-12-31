// Cliente Supabase do planner (camada de infraestrutura).
//
// Lê NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY de process.env.
// Estas são variáveis públicas (expostas ao navegador por serem NEXT_PUBLIC_),
// mas NUNCA devem ser hard-coded aqui nem commitadas: são preenchidas no painel
// da Vercel e em .env.local (ver docs e .env.example).
//
// Quando as variáveis estão ausentes, o app cai no backend localStorage (ver
// lib/planner/create-repository.ts); por isso este módulo nunca cria o cliente
// no carregamento — a criação é preguiçosa e só acontece quando o cliente é de
// fato pedido.

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/** Nome da variável de ambiente com a URL do projeto Supabase. */
const URL_ENV = 'NEXT_PUBLIC_SUPABASE_URL';
/** Nome da variável de ambiente com a chave pública (anon) do Supabase. */
const ANON_KEY_ENV = 'NEXT_PUBLIC_SUPABASE_ANON_KEY';

/** Lê uma variável de ambiente e devolve seu valor "trimado" (ou vazio). */
function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Indica se há configuração de Supabase utilizável no ambiente: só retorna
 * `true` quando AMBAS as variáveis estão presentes e não-vazias (após trim).
 *
 * Mantida legível em escopo de módulo para que os testes possam alternar o
 * resultado apenas definindo/limpando process.env.
 */
export function hasSupabaseEnv(): boolean {
  return readEnv(URL_ENV) !== '' && readEnv(ANON_KEY_ENV) !== '';
}

/** Singleton preguiçoso do cliente, criado só na primeira chamada. */
let browserClient: SupabaseClient | null = null;

/**
 * Devolve (criando na primeira vez) o cliente Supabase do navegador.
 *
 * Lança um Error em pt-BR quando as variáveis de ambiente estão ausentes, para
 * que uma configuração incompleta falhe de forma explícita em vez de criar um
 * cliente inválido silenciosamente. Os chamadores que querem o fallback para
 * localStorage devem checar {@link hasSupabaseEnv} antes (é o que o factory faz).
 */
export function getSupabaseBrowserClient(): SupabaseClient {
  if (browserClient) return browserClient;

  const url = readEnv(URL_ENV);
  const anonKey = readEnv(ANON_KEY_ENV);
  if (url === '' || anonKey === '') {
    throw new Error(
      `Configuração do Supabase ausente: defina ${URL_ENV} e ${ANON_KEY_ENV} ` +
        '(ver .env.example e docs/supabase-setup.md).',
    );
  }

  browserClient = createClient(url, anonKey);
  return browserClient;
}
