// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { hashPassword, verifyPassword } from '@/lib/auth/password';

// Testa o round-trip hash/verify e os caminhos de rejeição. Usa ambiente node
// porque scrypt vem do módulo 'crypto' do Node.

describe('hashPassword / verifyPassword', () => {
  it('faz round-trip: a senha correta valida contra o hash gerado', () => {
    const hash = hashPassword('senha-correta-123');
    expect(verifyPassword('senha-correta-123', hash)).toBe(true);
  });

  it('gera hashes diferentes para a mesma senha (salt aleatório)', () => {
    const a = hashPassword('mesma-senha');
    const b = hashPassword('mesma-senha');
    expect(a).not.toBe(b);
    // Ainda assim ambos validam a senha original.
    expect(verifyPassword('mesma-senha', a)).toBe(true);
    expect(verifyPassword('mesma-senha', b)).toBe(true);
  });

  it('serializa no formato documentado scrypt$N$salt$hash', () => {
    const hash = hashPassword('qualquer');
    const parts = hash.split('$');
    expect(parts).toHaveLength(4);
    expect(parts[0]).toBe('scrypt');
    expect(Number(parts[1])).toBe(16384);
    expect(parts[2].length).toBeGreaterThan(0);
    expect(parts[3].length).toBeGreaterThan(0);
  });

  it('retorna false para senha errada', () => {
    const hash = hashPassword('a-senha-real');
    expect(verifyPassword('a-senha-errada', hash)).toBe(false);
  });

  it('retorna false (sem lançar) para formato inválido', () => {
    expect(verifyPassword('x', 'não-é-um-hash')).toBe(false);
    expect(verifyPassword('x', '')).toBe(false);
    expect(verifyPassword('x', 'scrypt$16384$apenas-tres')).toBe(false);
    expect(verifyPassword('x', 'scrypt$16384$c2FsdA$aGFzaA$extra')).toBe(false);
  });

  it('retorna false para algoritmo desconhecido', () => {
    const hash = hashPassword('senha');
    const trocado = hash.replace('scrypt$', 'bcrypt$');
    expect(verifyPassword('senha', trocado)).toBe(false);
  });

  it('retorna false para custo não potência de 2', () => {
    const hash = hashPassword('senha');
    const parts = hash.split('$');
    parts[1] = '12345';
    expect(verifyPassword('senha', parts.join('$'))).toBe(false);
  });

  it('retorna false quando o hash armazenado foi adulterado', () => {
    const hash = hashPassword('senha');
    const parts = hash.split('$');
    // Inverte o último caractere da chave derivada.
    const ult = parts[3].slice(-1) === 'A' ? 'B' : 'A';
    parts[3] = parts[3].slice(0, -1) + ult;
    expect(verifyPassword('senha', parts.join('$'))).toBe(false);
  });
});
