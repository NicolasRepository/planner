// Token de sessão assinado para o login único fixo.
//
// RUNTIME: este módulo roda TANTO no Edge Runtime (importado por middleware.ts)
// QUANTO no runtime Node (route handlers). Por isso usa EXCLUSIVAMENTE a Web
// Crypto API global (globalThis.crypto.subtle) e TextEncoder — NUNCA
// 'node:crypto'. Não adicione aqui nenhum import de módulo Node; quebraria o
// middleware no Edge (ver lib/auth/password.ts para o lado Node/scrypt).
//
// FORMATO DO TOKEN:
//   <payloadB64url>.<sigB64url>
// onde payload é o JSON { v: 1, exp: <epoch ms> } codificado em base64url e a
// assinatura é HMAC-SHA256 do payload (também em base64url). A validação
// recomputa o HMAC e compara os bytes em tempo constante, rejeitando tokens
// adulterados, com assinatura inválida, malformados ou expirados.

/** Versão do envelope do payload; permite evolução futura do formato. */
const PAYLOAD_VERSION = 1;

/** Duração de uma sessão (7 dias) em milissegundos. */
export const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

/** Nome do cookie que carrega o token de sessão. */
export const SESSION_COOKIE_NAME = 'planner_session';

interface SessionPayload {
  /** Versão do envelope. */
  v: number;
  /** Instante de expiração (epoch em ms). */
  exp: number;
}

/** Codifica bytes em base64url (sem padding), compatível com Edge e Node. */
function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  // btoa existe tanto no Edge quanto no Node 22 (global).
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Decodifica uma string base64url em bytes. Lança se a entrada for inválida. */
function fromBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const encoder = new TextEncoder();

/** Importa o segredo como chave HMAC-SHA256 da Web Crypto. */
async function importHmacKey(secret: string): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

/** Assina `payloadB64url` com o segredo e devolve a assinatura em bytes. */
async function signPayload(
  payloadB64url: string,
  secret: string,
): Promise<Uint8Array> {
  const key = await importHmacKey(secret);
  const signature = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(payloadB64url),
  );
  return new Uint8Array(signature);
}

/** Compara dois buffers em tempo constante (independe de onde diferem). */
function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

/**
 * Emite um token de sessão assinado, válido por {@link SESSION_DURATION_MS} a
 * partir de `now` (padrão: agora). O payload mínimo é { v, exp }.
 */
export async function createSessionToken(
  secret: string,
  now: number = Date.now(),
): Promise<string> {
  const payload: SessionPayload = {
    v: PAYLOAD_VERSION,
    exp: now + SESSION_DURATION_MS,
  };
  const payloadB64url = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await signPayload(payloadB64url, secret);
  return `${payloadB64url}.${toBase64Url(signature)}`;
}

/**
 * Valida um token de sessão: confere a assinatura HMAC (em tempo constante), o
 * envelope e a expiração. Retorna `{ valid: false }` para token ausente,
 * malformado, adulterado, com assinatura inválida, de outro segredo ou
 * expirado (`exp <= now`). Nunca lança.
 */
export async function verifySessionToken(
  token: string | undefined | null,
  secret: string,
  now: number = Date.now(),
): Promise<{ valid: boolean }> {
  if (typeof token !== 'string' || token === '') return { valid: false };
  if (typeof secret !== 'string' || secret === '') return { valid: false };

  const dot = token.indexOf('.');
  if (dot <= 0 || dot === token.length - 1) return { valid: false };

  const payloadB64url = token.slice(0, dot);
  const sigB64url = token.slice(dot + 1);
  if (token.indexOf('.', dot + 1) !== -1) return { valid: false };

  let providedSig: Uint8Array;
  try {
    providedSig = fromBase64Url(sigB64url);
  } catch {
    return { valid: false };
  }

  let expectedSig: Uint8Array;
  try {
    expectedSig = await signPayload(payloadB64url, secret);
  } catch {
    return { valid: false };
  }

  if (!constantTimeEqual(providedSig, expectedSig)) return { valid: false };

  // Assinatura confere: o payload é confiável. Agora validamos o conteúdo.
  let payload: SessionPayload;
  try {
    const json = new TextDecoder().decode(fromBase64Url(payloadB64url));
    payload = JSON.parse(json) as SessionPayload;
  } catch {
    return { valid: false };
  }

  if (
    typeof payload !== 'object' ||
    payload === null ||
    payload.v !== PAYLOAD_VERSION ||
    typeof payload.exp !== 'number' ||
    !Number.isFinite(payload.exp)
  ) {
    return { valid: false };
  }

  if (payload.exp <= now) return { valid: false };

  return { valid: true };
}
