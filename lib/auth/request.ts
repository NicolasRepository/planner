// Helpers de requisição para as rotas mutantes de auth (login/logout).
//
// RUNTIME: puro, sem dependências de Node nem de Next; usa apenas a API Web
// padrão (Request/Headers/URL). Seguro para Node e Edge.

/**
 * Checagem de origem same-origin para defesa contra CSRF em rotas mutantes
 * (ver docs/prevencao-de-erros.md). Compara o header `Origin` com o host da
 * requisição (via `Host`). Regras:
 * - Sem header `Origin` (ex.: alguns clientes não-navegador): tratamos como
 *   same-origin para não quebrar chamadas legítimas server-to-server; a
 *   proteção principal visa requisições cross-site de navegador, que SEMPRE
 *   enviam `Origin` em POST.
 * - Com `Origin`: o host da origem precisa bater com o host da requisição.
 * - `Origin` presente mas malformado, ou host indeterminável: rejeita.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (origin === null || origin === '') return true;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }

  const forwardedHost = request.headers.get('x-forwarded-host');
  const host = forwardedHost ?? request.headers.get('host');
  if (host === null || host === '') {
    // Sem host confiável para comparar: falha fechado.
    return false;
  }

  return originHost === host;
}
