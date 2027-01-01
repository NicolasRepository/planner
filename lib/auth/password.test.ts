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
    // Adultera a chave derivada no nível dos BYTES (não da string base64):
    // decodifica, inverte o primeiro byte (XOR 0xff) e re-encoda. Assim a
    // mudança é GARANTIDA (trocar só o último char base64 poderia decodificar
    // para os mesmos bytes por causa do padding) e o tamanho do buffer é
    // preservado — o que mantém o caminho de timingSafeEqual, já que
    // verifyPassword deriva a chave usando expected.length.
    const derivado = Buffer.from(parts[3], 'base64');
    derivado[0] ^= 0xff;
    parts[3] = derivado.toString('base64');
    expect(verifyPassword('senha', parts.join('$'))).toBe(false);
  });
});
