// Hash e verificação de senha para o login único fixo (camada de auth).
//
// RUNTIME: este módulo usa o módulo 'crypto' nativo do Node (scrypt,
// randomBytes, timingSafeEqual) e portanto SÓ pode ser importado em código que
// roda no runtime Node — route handlers em app/api/**/route.ts (que fixam
// `export const runtime = 'nodejs'`) e o script scripts/gerar-hash-senha.mjs.
// NUNCA importe este módulo em middleware.ts nem em qualquer módulo que o
// middleware importe: o Edge Runtime não expõe 'node:crypto'. A assinatura do
// cookie (que precisa rodar no Edge) fica em lib/auth/session.ts, usando apenas
// a Web Crypto API.
//
// FORMATO DO HASH (fonte da verdade; o script .mjs duplica o MESMO formato):
//   scrypt$<N>$<saltBase64>$<hashBase64>
// onde:
//   - "scrypt" é o identificador do algoritmo;
//   - <N> é o custo (parâmetro `cost` do scrypt); usamos 16384 (2**14);
//   - <saltBase64> é o salt aleatório (16 bytes) em base64;
//   - <hashBase64> é a chave derivada (KEYLEN = 64 bytes) em base64.
// A verificação é resistente a timing (crypto.timingSafeEqual) e retorna false
// para qualquer formato inválido, sem lançar.

import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';

/** Custo (CPU/memória) do scrypt. Potência de 2 exigida pelo parâmetro `cost`. */
const SCRYPT_COST = 16384;
/** Tamanho em bytes da chave derivada. */
const KEY_LENGTH = 64;
/** Tamanho em bytes do salt aleatório. */
const SALT_LENGTH = 16;
/** Identificador do algoritmo no início da string serializada. */
const ALGORITHM = 'scrypt';

/**
 * Deriva o hash de `password` com um salt novo e aleatório e devolve a string
 * serializada no formato documentado no topo deste arquivo. Usada pelo script
 * gerador de hash; o valor resultante vai em APP_AUTH_PASSWORD_HASH.
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(SALT_LENGTH);
  const derived = scryptSync(password, salt, KEY_LENGTH, { cost: SCRYPT_COST });
  return [
    ALGORITHM,
    String(SCRYPT_COST),
    salt.toString('base64'),
    derived.toString('base64'),
  ].join('$');
}

/**
 * Verifica se `password` corresponde ao hash serializado `stored`.
 *
 * Retorna `false` (sem lançar) quando `stored` tem formato inválido, custo não
 * numérico, ou o salt/hash não são base64 válidos. A comparação final é feita
 * em tempo constante com {@link timingSafeEqual} para não vazar informação por
 * canal de tempo.
 */
export function verifyPassword(password: string, stored: string): boolean {
  if (typeof password !== 'string' || typeof stored !== 'string') return false;

  const parts = stored.split('$');
  if (parts.length !== 4) return false;

  const [algorithm, costRaw, saltB64, hashB64] = parts;
  if (algorithm !== ALGORITHM) return false;

  const cost = Number(costRaw);
  if (!Number.isInteger(cost) || cost <= 1 || (cost & (cost - 1)) !== 0) {
    // scrypt exige que o custo seja uma potência de 2 maior que 1.
    return false;
  }

  let salt: Buffer;
  let expected: Buffer;
  try {
    salt = Buffer.from(saltB64, 'base64');
    expected = Buffer.from(hashB64, 'base64');
  } catch {
    return false;
  }
  if (salt.length === 0 || expected.length === 0) return false;

  let derived: Buffer;
  try {
    derived = scryptSync(password, salt, expected.length, { cost });
  } catch {
    // Parâmetros inválidos (ex.: custo absurdo) não devem derrubar o login.
    return false;
  }

  // timingSafeEqual exige buffers do mesmo tamanho.
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}
