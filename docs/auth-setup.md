# Setup da autenticação (login único fixo)

Este guia é um **runbook manual**: são passos que **você** executa (o agente não
tem acesso ao painel da Vercel e não pode definir variáveis de ambiente por
você). Ao final, o app passa a exigir um **login único fixo** antes de mostrar a
interface do planner.

## Modelo: login único fixo

Não há cadastro nem múltiplos usuários. Existe **um único** par usuário/senha,
definido por variáveis de ambiente **server-side**:

- `APP_AUTH_USERNAME` — o nome de usuário aceito no login.
- `APP_AUTH_PASSWORD_HASH` — o **hash** (scrypt) da senha, **nunca** a senha em
  texto puro.
- `APP_AUTH_SECRET` — um segredo aleatório forte que **assina** o cookie de
  sessão (HMAC).

As três são **server-side** e usam esse nome **sem** o prefixo `NEXT_PUBLIC_` de
propósito: assim elas **não entram no bundle do cliente**. O código que as lê
está em [`../lib/auth/config.ts`](../lib/auth/config.ts). Com as três presentes e
não-vazias, o `middleware.ts` protege as rotas e redireciona para `/login`; se
qualquer uma faltar, o login fica **não configurado**.

> O cookie de sessão é **HttpOnly / Secure / SameSite=lax** e é assinado por HMAC
> (Web Crypto) para funcionar tanto no Edge Runtime do middleware quanto no
> runtime Node dos route handlers. A verificação da senha contra o hash scrypt
> acontece **somente no route handler** (runtime Node), nunca no middleware.

## Passo a passo

### 1. Gerar o hash da senha

Na raiz do projeto, rode o gerador. Ele **nunca** ecoa nem guarda a senha em
texto puro — imprime apenas o hash serializado:

```bash
npm run gerar-hash-senha
# (ele pergunta a senha sem ecoar o que você digita)
```

Ou, de forma equivalente, chamando o script direto:

```bash
node scripts/gerar-hash-senha.mjs
```

> Prefira o modo interativo (sem argumento): passar a senha como argumento na
> linha de comando a deixa registrada no histórico do shell. Em qualquer caso,
> **guarde apenas o hash** impresso — o valor começa com `scrypt$...`. Esse é o
> conteúdo de `APP_AUTH_PASSWORD_HASH`.

### 2. Gerar o `APP_AUTH_SECRET`

Use um valor aleatório **forte** (não reaproveite senhas). Por exemplo:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Copie a saída para `APP_AUTH_SECRET`.

### 3. Configurar o ambiente local (`.env.local`)

1. Se ainda não existir, copie o exemplo:
   ```bash
   cp .env.example .env.local
   ```
2. Preencha as três variáveis:
   ```bash
   APP_AUTH_USERNAME=...
   APP_AUTH_PASSWORD_HASH=scrypt$...        # saída do passo 1
   APP_AUTH_SECRET=...                       # saída do passo 2
   ```
3. O `.env.local` **não** é versionado (o `.gitignore` já ignora `.env` e
   `.env*.local`). **Nunca comite valores reais.**
4. Reinicie o `npm run dev` para o Next recarregar as variáveis.

### 4. Configurar o ambiente na Vercel

1. No dashboard da Vercel, abra o projeto → **Settings → Environment Variables**.
2. Adicione as **três** variáveis, marcando os ambientes **Production** e
   **Preview**:
   - `APP_AUTH_USERNAME`
   - `APP_AUTH_PASSWORD_HASH`
   - `APP_AUTH_SECRET`
3. Faça um **redeploy** para que o build passe a enxergar as variáveis (variáveis
   novas não entram em deploys já existentes).

### 5. Verificar o comportamento

- Com as três variáveis **presentes**, abrir o app sem sessão redireciona para
  `/login`. Após logar com o usuário/senha corretos, a home abre e um botão
  **Sair** encerra a sessão.
- Com qualquer variável **ausente**, o login fica não configurado (o middleware
  falha fechado). Confira que as três estão definidas no ambiente em uso.

## Implicação de segurança (importante)

**O login único fixo protege apenas a INTERFACE, não os dados.**

Este app é **client-side** e usa o Supabase a partir do navegador: a chave
`NEXT_PUBLIC_SUPABASE_ANON_KEY` é, por definição, pública e **vai no bundle**
entregue ao cliente. As políticas RLS atuais (ver
[`supabase-setup.md`](./supabase-setup.md) e
[`../supabase/migrations/0001_init_planner.sql`](../supabase/migrations/0001_init_planner.sql))
liberam todas as operações para o papel **`anon`**.

Por consequência, qualquer pessoa de posse da **URL do projeto Supabase + a chave
anon** (ambas presentes no bundle do cliente) pode ler e escrever os dados
**direto na API do Supabase**, **contornando** a tela de login. O login único
fixo evita o acesso casual pela UI, mas **não** é uma barreira de dados.

Segurança **real de dados** exigiria **Supabase Auth + RLS por usuário** (coluna
`user_id uuid default auth.uid()` e políticas `using (auth.uid() = user_id)`, já
documentadas e comentadas como variante no fim da migration). Esse é o modelo que
o usuário optou por **NÃO adotar agora**, registrado aqui como **trilha de
evolução**. Esta fase **não** altera o RLS nem implementa multiusuário.
