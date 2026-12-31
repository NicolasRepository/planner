// @vitest-environment node
import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import {
  SESSION_DURATION_MS,
  createSessionToken,
  verifySessionToken,
} from '@/lib/auth/session';

// Exercita a emissão/validação do token assinado via Web Crypto. Ambiente node:
// o Node 22 (e o vitest em ambiente node) expõe globalThis.crypto.subtle, o
// mesmo que o Edge Runtime usa — logo este teste cobre o caminho do middleware.

// O valor do segredo é irrelevante para os testes (qualquer string não-vazia e
// longa serve); geramos em runtime com a crypto nativa do Node para não deixar
// um literal de alta entropia no fonte, que o gitleaks (generic-api-key)
// sinalizaria como falso-positivo.
const SECRET = randomBytes(24).toString('hex');

describe('createSessionToken / verifySessionToken', () => {
  it('faz round-trip: token recém-emitido é válido', async () => {
    const token = await createSessionToken(SECRET);
    const { valid } = await verifySessionToken(token, SECRET);
    expect(valid).toBe(true);
  });

  it('tem o formato <payload>.<assinatura>', async () => {
    const token = await createSessionToken(SECRET);
    expect(token.split('.')).toHaveLength(2);
  });

  it('rejeita token com payload adulterado', async () => {
    const token = await createSessionToken(SECRET);
    const [payload, sig] = token.split('.');
    // Altera um caractere do payload mantendo a assinatura antiga.
    const alterado = (payload[0] === 'A' ? 'B' : 'A') + payload.slice(1);
    const { valid } = await verifySessionToken(`${alterado}.${sig}`, SECRET);
    expect(valid).toBe(false);
  });

  it('rejeita token com assinatura trocada', async () => {
    const token = await createSessionToken(SECRET);
    const [payload] = token.split('.');
    const outro = await createSessionToken(SECRET + 'x');
    const [, sigOutro] = outro.split('.');
    const { valid } = await verifySessionToken(
      `${payload}.${sigOutro}`,
      SECRET,
    );
    expect(valid).toBe(false);
  });

  it('rejeita token expirado (exp no passado)', async () => {
    // Emite "no passado" o suficiente para já ter expirado em relação a `now`.
    const emissao = 1_000_000;
    const token = await createSessionToken(SECRET, emissao);
    const agora = emissao + SESSION_DURATION_MS + 1;
    const { valid } = await verifySessionToken(token, SECRET, agora);
    expect(valid).toBe(false);
  });

  it('aceita token no limite antes de expirar e rejeita no limite exato', async () => {
    const emissao = 1_000_000;
    const token = await createSessionToken(SECRET, emissao);
    const exp = emissao + SESSION_DURATION_MS;
    expect((await verifySessionToken(token, SECRET, exp - 1)).valid).toBe(true);
    // exp <= now => inválido.
    expect((await verifySessionToken(token, SECRET, exp)).valid).toBe(false);
  });

  it('rejeita token verificado com segredo diferente', async () => {
    const token = await createSessionToken(SECRET);
    const { valid } = await verifySessionToken(token, 'outro-segredo');
    expect(valid).toBe(false);
  });

  it('rejeita strings malformadas e vazias (sem lançar)', async () => {
    expect((await verifySessionToken('', SECRET)).valid).toBe(false);
    expect((await verifySessionToken('sem-ponto', SECRET)).valid).toBe(false);
    expect((await verifySessionToken('a.b.c', SECRET)).valid).toBe(false);
    expect((await verifySessionToken('.xyz', SECRET)).valid).toBe(false);
    expect((await verifySessionToken('xyz.', SECRET)).valid).toBe(false);
    expect((await verifySessionToken(undefined, SECRET)).valid).toBe(false);
    expect((await verifySessionToken(null, SECRET)).valid).toBe(false);
  });

  it('rejeita quando o segredo está vazio', async () => {
    const token = await createSessionToken(SECRET);
    expect((await verifySessionToken(token, '')).valid).toBe(false);
  });
});
