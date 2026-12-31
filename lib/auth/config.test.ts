// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { getAuthConfig, isAuthConfigured } from '@/lib/auth/config';

// Testa o predicado isAuthConfigured() e getAuthConfig() alternando as três
// variáveis de ambiente, preservando/restaurando o estado (padrão de
// lib/supabase/client.test.ts).

describe('config de auth', () => {
  const userAntes = process.env.APP_AUTH_USERNAME;
  const hashAntes = process.env.APP_AUTH_PASSWORD_HASH;
  const secretAntes = process.env.APP_AUTH_SECRET;

  beforeEach(() => {
    delete process.env.APP_AUTH_USERNAME;
    delete process.env.APP_AUTH_PASSWORD_HASH;
    delete process.env.APP_AUTH_SECRET;
  });

  afterEach(() => {
    if (userAntes === undefined) delete process.env.APP_AUTH_USERNAME;
    else process.env.APP_AUTH_USERNAME = userAntes;
    if (hashAntes === undefined) delete process.env.APP_AUTH_PASSWORD_HASH;
    else process.env.APP_AUTH_PASSWORD_HASH = hashAntes;
    if (secretAntes === undefined) delete process.env.APP_AUTH_SECRET;
    else process.env.APP_AUTH_SECRET = secretAntes;
  });

  it('isAuthConfigured retorna true quando as três estão presentes', () => {
    process.env.APP_AUTH_USERNAME = 'admin';
    process.env.APP_AUTH_PASSWORD_HASH = 'scrypt$16384$c2FsdA$aGFzaA';
    process.env.APP_AUTH_SECRET = 'segredo';
    expect(isAuthConfigured()).toBe(true);
  });

  it('isAuthConfigured retorna false quando falta qualquer uma', () => {
    process.env.APP_AUTH_USERNAME = 'admin';
    process.env.APP_AUTH_PASSWORD_HASH = 'scrypt$16384$c2FsdA$aGFzaA';
    // sem APP_AUTH_SECRET
    expect(isAuthConfigured()).toBe(false);
  });

  it('trata valores só com espaços como ausentes', () => {
    process.env.APP_AUTH_USERNAME = '  ';
    process.env.APP_AUTH_PASSWORD_HASH = '\t';
    process.env.APP_AUTH_SECRET = ' ';
    expect(isAuthConfigured()).toBe(false);
  });

  it('getAuthConfig devolve os valores "trimados"', () => {
    process.env.APP_AUTH_USERNAME = '  admin  ';
    process.env.APP_AUTH_PASSWORD_HASH = ' hash ';
    process.env.APP_AUTH_SECRET = ' seg ';
    expect(getAuthConfig()).toEqual({
      username: 'admin',
      passwordHash: 'hash',
      secret: 'seg',
    });
  });

  it('getAuthConfig devolve strings vazias quando ausente', () => {
    expect(getAuthConfig()).toEqual({
      username: '',
      passwordHash: '',
      secret: '',
    });
  });
});
