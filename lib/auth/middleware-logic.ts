// Decisão pura de roteamento do middleware de autenticação.
//
// Separada de middleware.ts para ser 100% testável sem Next/Edge: recebe fatos
// já computados (se a rota é a de login e se há sessão válida) e devolve a ação
// desejada. O middleware fica só com o I/O (ler cookie, validar o token, montar
// o NextResponse). NÃO importa nada de Next nem 'node:crypto' — assim pode ser
// importado com segurança pelo middleware no Edge Runtime.

/** Ação que o middleware deve tomar a partir da decisão pura. */
export type MiddlewareDecision = 'allow' | 'redirect-login' | 'redirect-home';

export interface DecideInput {
  /** Caminho da requisição (apenas para contexto/documentação). */
  pathname: string;
  /** Se a rota atual é a tela de login (/login). */
  isLoginRoute: boolean;
  /** Se há um cookie de sessão válido (assinatura + expiração conferidas). */
  hasValidSession: boolean;
}

/**
 * Regras:
 * - Na rota de login com sessão válida -> manda para a home ('redirect-home'),
 *   evitando mostrar o login a quem já está autenticado.
 * - Na rota de login sem sessão -> deixa passar ('allow').
 * - Em qualquer rota protegida sem sessão válida -> manda para o login
 *   ('redirect-login'). É o comportamento fail-closed: sessão ausente,
 *   expirada, adulterada OU segredo ausente caem todos aqui.
 * - Em rota protegida com sessão válida -> deixa passar ('allow').
 */
export function decide({
  isLoginRoute,
  hasValidSession,
}: DecideInput): MiddlewareDecision {
  if (isLoginRoute) {
    return hasValidSession ? 'redirect-home' : 'allow';
  }
  return hasValidSession ? 'allow' : 'redirect-login';
}
