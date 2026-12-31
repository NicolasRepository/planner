// Route handler de login do login único fixo (POST, runtime Node).
//
// Roda no runtime Node (fixado abaixo) porque a verificação da senha usa scrypt
// do módulo 'crypto' do Node (via lib/auth/password.ts). A assinatura do cookie
// usa Web Crypto (lib/auth/session.ts), compatível com Node e Edge.
//
// Segurança (ver docs/prevencao-de-erros.md):
// - Só POST; checagem de origem same-origin (defesa CSRF) rejeita cross-origin.
// - Credenciais e segredo vêm de process.env server-side (sem NEXT_PUBLIC_).
// - Erro de credencial => 401 com mensagem GENÉRICA em pt-BR, sem revelar qual
//   campo falhou; erro bruto só no log do servidor.
// - Cookie de sessão HttpOnly, Secure, SameSite=lax, Path=/, assinado.

import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

import { getAuthConfig, isAuthConfigured } from '@/lib/auth/config';
import { verifyPassword } from '@/lib/auth/password';
import {
  SESSION_COOKIE_NAME,
  SESSION_DURATION_MS,
  createSessionToken,
} from '@/lib/auth/session';
import { isSameOrigin } from '@/lib/auth/request';

export const runtime = 'nodejs';

/** Mensagem genérica de credenciais inválidas (não revela qual campo falhou). */
const CREDENCIAIS_INVALIDAS = 'Usuário ou senha inválidos.';
/** Mensagem genérica para erros de servidor/configuração. */
const ERRO_SERVIDOR =
  'Não foi possível concluir o login. Tente novamente mais tarde.';

export async function POST(request: Request): Promise<Response> {
  // Defesa CSRF: rejeita requisições cross-origin em rota mutante.
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Origem não permitida.' }, { status: 403 });
  }

  // Fail-closed: sem configuração completa de auth não há como validar nada.
  if (!isAuthConfigured()) {
    console.error(
      '[auth/login] configuração ausente: defina APP_AUTH_USERNAME, ' +
        'APP_AUTH_PASSWORD_HASH e APP_AUTH_SECRET.',
    );
    return NextResponse.json({ error: ERRO_SERVIDOR }, { status: 500 });
  }

  let username = '';
  let password = '';
  try {
    const body = (await request.json()) as unknown;
    if (typeof body === 'object' && body !== null) {
      const record = body as Record<string, unknown>;
      if (typeof record.username === 'string') username = record.username;
      if (typeof record.password === 'string') password = record.password;
    }
  } catch (error) {
    // Corpo inválido/ausente é tratado como credencial inválida (genérico).
    console.error('[auth/login] corpo JSON inválido:', error);
    return NextResponse.json(
      { error: CREDENCIAIS_INVALIDAS },
      { status: 401 },
    );
  }

  const config = getAuthConfig();
  const usernameOk = username === config.username;
  const passwordOk = verifyPassword(password, config.passwordHash);
  if (!usernameOk || !passwordOk) {
    // NÃO distingue usuário de senha na resposta (mensagem única e genérica).
    return NextResponse.json(
      { error: CREDENCIAIS_INVALIDAS },
      { status: 401 },
    );
  }

  let token: string;
  try {
    token = await createSessionToken(config.secret);
  } catch (error) {
    console.error('[auth/login] falha ao assinar a sessão:', error);
    return NextResponse.json({ error: ERRO_SERVIDOR }, { status: 500 });
  }

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    // Secure só em produção (HTTPS). Em dev (HTTP puro, ex.: localhost) o
    // navegador não envia cookie Secure, o que inviabilizaria o login local.
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(SESSION_DURATION_MS / 1000),
  });

  return NextResponse.json({ ok: true }, { status: 200 });
}
