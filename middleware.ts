// Middleware de proteção de rotas do login único fixo.
//
// RUNTIME CRÍTICO: este arquivo roda no Edge Runtime do Next, onde o módulo
// 'crypto' do Node (scrypt, createHmac, timingSafeEqual) NÃO existe — só a Web
// Crypto API (globalThis.crypto.subtle). Por isso só importamos de
// lib/auth/session.ts (Web Crypto) e lib/auth/middleware-logic.ts (puro) e do
// config (apenas process.env). NUNCA importe aqui — nem transitivamente —
// lib/auth/password.ts ou 'node:crypto'.
//
// O middleware só faz I/O: lê o cookie, valida o token com Web Crypto e aplica
// a decisão pura de lib/auth/middleware-logic.ts para redirecionar ou seguir.

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { getAuthConfig } from '@/lib/auth/config';
import { decide } from '@/lib/auth/middleware-logic';
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/lib/auth/session';

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const isLoginRoute = pathname === '/login';

  // Fail-closed: sem segredo configurado, nenhuma sessão pode ser válida.
  const { secret } = getAuthConfig();
  let hasValidSession = false;
  if (secret !== '') {
    const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const { valid } = await verifySessionToken(token, secret);
    hasValidSession = valid;
  }

  const decision = decide({ pathname, isLoginRoute, hasValidSession });

  if (decision === 'redirect-login') {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }

  if (decision === 'redirect-home') {
    const url = request.nextUrl.clone();
    url.pathname = '/';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // Protege tudo, EXCETO: internos do Next (_next/static, _next/image), o
  // favicon, as rotas de auth (precisam responder sem sessão, senão loop) e
  // qualquer arquivo com extensão (assets estáticos como .svg, .png, .ico).
  matcher: [
    '/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\..*).*)',
  ],
};
