import { describe, expect, it } from 'vitest';

import { decide } from '@/lib/auth/middleware-logic';

// Testa a decisão pura do middleware (sem Next/Edge). Cobre a matriz de rota x
// sessão descrita na feature.

describe('decide (lógica do middleware)', () => {
  it('/login com sessão válida => redireciona para a home', () => {
    expect(
      decide({ pathname: '/login', isLoginRoute: true, hasValidSession: true }),
    ).toBe('redirect-home');
  });

  it('/login sem sessão => deixa passar', () => {
    expect(
      decide({ pathname: '/login', isLoginRoute: true, hasValidSession: false }),
    ).toBe('allow');
  });

  it('rota protegida sem sessão => redireciona para o login', () => {
    expect(
      decide({ pathname: '/', isLoginRoute: false, hasValidSession: false }),
    ).toBe('redirect-login');
  });

  it('rota protegida com sessão => deixa passar', () => {
    expect(
      decide({ pathname: '/', isLoginRoute: false, hasValidSession: true }),
    ).toBe('allow');
  });

  it('outra rota protegida sem sessão => redireciona para o login', () => {
    expect(
      decide({
        pathname: '/relatorios',
        isLoginRoute: false,
        hasValidSession: false,
      }),
    ).toBe('redirect-login');
  });
});
