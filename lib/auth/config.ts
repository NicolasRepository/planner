// Configuração de autenticação do login único fixo (camada de infraestrutura).
//
// Lê três variáveis de ambiente SERVER-SIDE de process.env. Elas NÃO usam o
// prefixo NEXT_PUBLIC_ de propósito: não podem ir ao bundle do cliente, pois
// carregam credenciais e o segredo de assinatura do cookie. Nenhum valor é
// hard-coded aqui — tudo vem do ambiente (ver .env.example). Segue o padrão de
// lib/supabase/client.ts (helper de leitura com trim + predicado puro testável).

/** Nome da variável com o nome de usuário único aceito no login. */
const USERNAME_ENV = 'APP_AUTH_USERNAME';
/** Nome da variável com o hash scrypt da senha (ver lib/auth/password.ts). */
const PASSWORD_HASH_ENV = 'APP_AUTH_PASSWORD_HASH';
/** Nome da variável com o segredo HMAC que assina o cookie de sessão. */
const SECRET_ENV = 'APP_AUTH_SECRET';

/** Lê uma variável de ambiente e devolve seu valor "trimado" (ou vazio). */
function readEnv(name: string): string {
  const value = process.env[name];
  return typeof value === 'string' ? value.trim() : '';
}

export interface AuthConfig {
  /** Nome de usuário aceito (pode ser string vazia se não configurado). */
  username: string;
  /** Hash serializado da senha (pode ser vazio se não configurado). */
  passwordHash: string;
  /** Segredo de assinatura do cookie (pode ser vazio se não configurado). */
  secret: string;
}

/** Devolve a configuração de auth lida do ambiente (valores já "trimados"). */
export function getAuthConfig(): AuthConfig {
  return {
    username: readEnv(USERNAME_ENV),
    passwordHash: readEnv(PASSWORD_HASH_ENV),
    secret: readEnv(SECRET_ENV),
  };
}

/**
 * Indica se a autenticação está completamente configurada: só retorna `true`
 * quando as TRÊS variáveis estão presentes e não-vazias (após trim). Mantida
 * como predicado puro para que os testes possam alternar o resultado apenas
 * definindo/limpando process.env.
 */
export function isAuthConfigured(): boolean {
  const { username, passwordHash, secret } = getAuthConfig();
  return username !== '' && passwordHash !== '' && secret !== '';
}
