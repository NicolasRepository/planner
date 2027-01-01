// Route handler de logout do login único fixo (POST, runtime Node).
//
// Limpa o cookie de sessão. Mantido no runtime Node por consistência com o
// login; não usa 'node:crypto' (só mexe no cookie), então poderia ser Edge.
// Faz checagem de origem same-origin por ser uma rota mutante (defesa CSRF).

import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

import { SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { isSameOrigin } from '@/lib/auth/request';

export const runtime = 'nodejs';

export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: 'Origem não permitida.' }, { status: 403 });
  }

  const cookieStore = await cookies();
  // Expira o cookie imediatamente (maxAge:0) mantendo os mesmos atributos de
  // escopo/segurança usados na emissão, para garantir a remoção no navegador.
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    // Mesma condição do login: Secure só em produção. Precisa casar com os
    // atributos da emissão para o navegador aceitar a remoção do cookie.
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });

  return NextResponse.json({ ok: true }, { status: 200 });
}
