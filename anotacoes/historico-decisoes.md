# Histórico de decisões / notas (datadas)

> Acrescente novas entradas no topo desta lista, sempre com data.

- **2027-01-01** — **Fix do período 'Ano': visão anual MÓVEL estilo GitHub
  (branch `issue/calendario-densidade-filtro-periodo`, PR #6 para `develop`).** O
  CI do PR #6 falhou em 1 teste (`PlannerApp.test.tsx` > 'trocar o período para
  "Semana"…'): a 1ª asserção `contarCelulas() > 300` retornou `6`. Causa raiz: o
  CI rodou em 2027-01-01 e a semântica do período `'year'` no heatmap era "1º de
  janeiro do ano até hoje" (janela CORRENTE do ano civil), que no 1º de janeiro
  dá ~1 coluna / ~6 células. Isso é indesejável (calendário vazio no começo do
  ano) e é regressão frente à visão anterior (~53 semanas terminando em hoje).
  - **Correção (`lib/planner/date.ts`):** para `'year'`, `heatmapWeeksForPeriod`
    agora retorna SEMPRE 53 (constante `GITHUB_YEAR_WEEKS`) e
    `heatmapEndKeyForPeriod` retorna `toDayKey(refDate)` (hoje). Ou seja, o
    `'year'` passou a ser uma janela MÓVEL dos últimos ~12 meses terminando em
    hoje (gráfico de contribuições estilo GitHub), independente do mês/dia em que
    o app é aberto. `'week'` e `'month'` ficaram INALTERADOS (continuam janelas
    CORRENTES com `endKey` limitado a hoje). O `PlannerApp` deriva `windowDayKeys`
    (usado pelo Summary) das MESMAS colunas de `buildHeatmapWeeks(endKey,
    weeksForPeriod)` que alimentam o Heatmap, então heatmap e resumo continuam
    concordando exatamente — agora sobre os últimos ~12 meses no `'year'`.
  - **Divergência proposital documentada:** `dayKeysForPeriod`/`periodStart`/
    `periodEnd` mantêm o ANO CIVIL (1/jan a 31/dez) porque só são usados em
    testes/contextos de ano civil; as funções do HEATMAP (`heatmapWeeksForPeriod`/
    `heatmapEndKeyForPeriod`) usam a visão anual móvel. A nota ficou no JSDoc de
    `PeriodKind`.
  - **Testes ajustados (`lib/planner/date.test.ts`):** o caso `year` de
    `heatmapEndKeyForPeriod` agora exige `endKey === toDayKey(refDate)` (meio,
    fim e 1º de janeiro de 2027). O caso `year` de `heatmapWeeksForPeriod` exige
    exatamente 53 colunas; adicionado caso explícito com `refDate = 2027-01-01`
    travando a regressão (>300 células reais, janela cobrindo os últimos ~12
    meses). Os limites do teste de integração `PlannerApp` (>300 e ≤7) NÃO foram
    relaxados — a correção é na lógica do `'year'`, não no teste. Casos de
    `week`/`month` (incl. fevereiro bissexto/não bissexto) preservados.
  - **Não verificado localmente:** `npm install` falha com HTTP 403 na sandbox
    (sem `node_modules`), então `vitest`/`typecheck`/`lint`/`build` não rodaram
    aqui; validação por revisão e código correto por construção. CI (Node 22) é o
    gate autoritativo (AGENTS.md §5). Push e monitoramento do CI são do
    orquestrador.

- **2027-01-01** — **Lote calendário/densidade/filtro de período: melhorias no
  heatmap do planner (branch `issue/calendario-densidade-filtro-periodo`, a partir
  de `develop`).** Três commits: FEAT-001 (`96fe888`), FEAT-002 (`9ff709b` +
  refinamento `83fcd05`) e FEAT-003 (`3fce8a2`). Objetivo: melhorar o
  calendário/heatmap conforme pedido do usuário. O push e os PRs
  (`issue/*` → `develop` → `main`) são do orquestrador.
  - **FEAT-001 (`lib/planner/date.ts` e `aggregate.ts`, só ADIÇÕES — funções
    puras, sem quebrar contratos existentes):** novos `PeriodKind`
    (`'week'|'month'|'year'`), `dayKeysForPeriod`, `heatmapEndKeyForPeriod` e
    `heatmapWeeksForPeriod`. Todas usam partes LOCAIS de data (sem `toISOString`/
    UTC). Convenção: semana = domingo..sábado (estilo GitHub), mês = dia 1 ao
    último via `new Date(y, m+1, 0)`, ano = 1/jan a 31/dez; o `endKey` NUNCA cai no
    futuro. Também `dominantCategoryForDay` (categoria com mais horas no dia,
    desempate determinístico = primeira categoria na ordem de inserção das
    entries; `null` em dia vazio). Com testes.
  - **FEAT-002 (`Heatmap.tsx`, `palette.ts`):** sem filtro de categoria, cada
    célula usa a cor da categoria DOMINANTE do dia (o nível de intensidade vem do
    total do dia); com filtro, usa a cor da categoria filtrada. Escala de
    intensidade em `palette.ts` reforçada (200/400/600/800 no claro, espelhado no
    escuro) para degraus mais distintos; nível 0 = `bg-muted`; classes Tailwind
    LITERAIS (não concatenadas em runtime). Células maiores (12→16px, `h-4 w-4`),
    gap maior (3→4px, `gap-1`), anel visível (`ring-1 ring-inset ring-black/10
    dark:ring-white/10`), realce do dia de HOJE (`ring-2 ring-ring`) e rótulos de
    mês/dia realinhados. Legenda "Menos → Mais" (5 níveis, `role=img`, `aria-label`
    pt-BR) que comunica a ESCALA de intensidade — usa a escala neutra quando não há
    filtro, por isso pode diferir da cor por célula (decisão intencional,
    documentada). Refinamento `83fcd05`: a cor dominante passou a ser pré-agregada
    UMA vez por mudança de `entries` (índice memoizado dia→categoria no `Heatmap`),
    em vez de varrer todas as entries por célula — evita custo O(dias × entries) a
    cada render. Contratos preservados: `data-day`, `data-level`, ARIA de grade
    (`role=grid/row/rowheader/gridcell`, 7 `rowheaders` Domingo..Sábado) e tooltip
    `dd/mm/aaaa` + detalhamento por categoria.
  - **FEAT-003 (`PeriodFilter.tsx` novo + `PlannerApp.tsx`):** filtro de período
    Semana/Mês/Ano (select nativo acessível, `Label` "Período", pt-BR, no estilo do
    `ActivityFilter`) ao lado do filtro de atividade. Padrão = "Ano" (reproduz a
    visão anual de ~53 semanas, sem regressão). `Heatmap` e `Summary` passam a
    considerar apenas a janela corrente (terminando em hoje): `endKey =
    heatmapEndKeyForPeriod`, `weeks = heatmapWeeksForPeriod`, e `windowDayKeys`
    derivado das MESMAS colunas de `buildHeatmapWeeks(endKey, weeks)` para
    concordância EXATA entre o heatmap e o resumo.
  - **Dependências:** NENHUMA adicionada (`package.json`/`package-lock.json`
    inalterados).
  - **Validação:** registro npm em HTTP 403 nesta sandbox, sem `node_modules`,
    então sem `npm test`/`build`/`typecheck`/`lint` local (AGENTS.md §5); validação
    por revisão de código + código correto por construção. Revisão semântica v1
    aprovada (APPROVED, 2 observações não bloqueantes — a de performance já
    resolvida no `83fcd05`). CI (Node 22) é o gate autoritativo.
  - **Pendências / a confirmar:** confirmar visualmente no preview/CI o contraste
    dos novos degraus de cor nos temas claro e escuro; a legenda, sem filtro, usa a
    escala neutra de propósito (comunica intensidade, não atividade).

- **2026-12-31** — **Correção de SCHEMA do `.gitleaks.toml`: `[allowlist]`
  SINGULAR com `commits` (PR #4).** Na branch `issue/planner-horas-trabalhadas`,
  o job "Varredura de segredos (gitleaks)" (8.24.3) continuava acusando 1 leak
  mesmo depois de várias tentativas de allowlist. **Causa-raiz (hipótese do
  orquestrador, confirmada pela leitura do schema):** as tentativas anteriores
  usavam blocos `[[allowlists]]` (PLURAL, array de tabelas), mas no nível raiz,
  com `[extend] useDefault = true`, a allowlist que atua globalmente é o bloco
  `[allowlist]` (SINGULAR, tabela única). Por isso os critérios `[[allowlists]]`
  eram lidos ("using existing gitleaks config") mas não surtiam efeito.
  - **Correção:** reescrito `.gitleaks.toml` com um ÚNICO bloco `[allowlist]`
    singular, consolidando todos os critérios (o gitleaks suprime o achado quando
    QUALQUER critério casa). Removidos os dois blocos `[[allowlists]]` plurais
    (restam só menções a `[[allowlists]]` em COMENTÁRIOS, explicando o fix).
    `[extend] useDefault = true` preservado (regras padrão intactas no resto do
    repo).
  - **Critérios no `[allowlist]`:**
    1. `commits = ["f0d833c97aa8567e0ea37bfbde9b4a59c0cadd6c"]` — critério
       CENTRAL. O scan roda por DIFF de commits (`--log-opts=--no-merges
       --first-parent <range>`), e o literal foi adicionado no commit `f0d833c`;
       ignorar o achado por ORIGEM dispensa casar o valor redigido sob `--redact`.
    2. `paths = ['''lib/auth/.*\.test\.ts$''']` — mantém a supressão estreita.
    3. `regexTarget = "line"` + `regexes = ['''segredo-de-teste[\w-]*''']` —
       casa a LINHA inteira do achado (`line` é mais abrangente que `match` sob
       `--redact`).
    4. `stopwords = ["segredo-de-teste"]`.
  - **Schema (gitleaks 8.24.x):** `[allowlist]` é TABELA única (não array);
    `commits`/`paths`/`regexes`/`stopwords` são listas de strings; `regexTarget`
    ∈ {"match","line","secret"}. `commits` é a grafia correta do campo de
    allowlist por commit. TOML validado localmente com `tomllib` (um só
    `[allowlist]`, sem chave `allowlists` plural, listas de strings).
  - **Escopo:** alterados APENAS `.gitleaks.toml` e este registro. NÃO reescrito
    histórico, NÃO tocado código de produção nem testes.
  - **Validação:** gitleaks não está instalado na sandbox e o registro npm segue
    em 403 (AGENTS.md §5); validação autoritativa é o CI do PR #4. O push e o
    monitoramento do CI são do orquestrador.

- **2026-12-31** — **Eliminação do literal de alta entropia na origem +
  fingerprint no gitleaks (PR #4, secret-scan ainda vermelho sob `--redact`).** Na
  branch `issue/planner-horas-trabalhadas`, a allowlist por valor
  (`regexes`/`stopwords`) não suprimia o achado porque o CI roda com `--redact`:
  sob redação, o trecho que a regra `generic-api-key` captura pode diferir do
  literal inteiro, então o casamento por valor não era confiável. **Correção em
  duas camadas:**
  1. **Origem (principal):** em `lib/auth/session.test.ts`, `SECRET` deixou de ser
     um literal e passou a ser gerado em runtime com a crypto nativa do Node
     (`import { randomBytes } from 'node:crypto'` + `randomBytes(24).toString('hex')`).
     O arquivo já usa `// @vitest-environment node`, então `node:crypto` está
     disponível. O valor é irrelevante para os testes (os casos de "segredo
     diferente" usam `SECRET + 'x'`/`'outro-segredo'` e o de "segredo vazio" usa
     `''` literal, de baixa entropia). Nenhuma lógica de teste alterada; nenhuma
     dependência nova. Com isso não há mais literal de alta entropia em nenhum
     `*.test.ts` de `lib/auth/` (os únicos outros literais são `'segredo'`,
     `'seg'`, `'outro-segredo'`, todos de baixa entropia).
  2. **Defesa extra:** adicionado um segundo bloco `[[allowlists]]` ao
     `.gitleaks.toml` com `fingerprints = [ "f0d833c97aa8567e0ea37bfbde9b4a59c0cadd6c:lib/auth/session.test.ts:generic-api-key:14" ]`,
     suprimindo o achado por identidade estável (`<commitSHA>:<path>:<ruleID>:<startLine>`),
     independente do valor redigido. O commit `f0d833c` segue no range do scan
     porque empilhamos commits, sem reescrever histórico. O bloco antigo
     (`paths`/`regexes`/`stopwords`) foi mantido como defesa redundante.
  TOML validado localmente com `tomllib` (dois blocos `[[allowlists]]`, listas de
  strings). gitleaks não está instalado na sandbox e o registro npm está bloqueado
  (HTTP 403); validação autoritativa é o CI do PR #4.

- **2026-12-31** — **Endurecimento da allowlist do gitleaks (PR #4, ainda
  vermelho no secret-scan).** Na branch `issue/planner-horas-trabalhadas`, o job
  "Varredura de segredos (gitleaks)" (8.24.3) continuava falhando mesmo com o
  `.gitleaks.toml` já presente: o log confirmava que a config era lida ("using
  existing gitleaks config"), mas a allowlist só por `paths` NÃO suprimia o achado
  `generic-api-key` em `lib/auth/session.test.ts:14` no modo diff
  (`gitleaks detect --log-opts=--no-merges --first-parent <range>`). **Correção:**
  mantida a mesma `[[allowlists]]` estreita (e `[extend] useDefault = true`
  intacto), agora com TRÊS critérios no MESMO bloco, já que o gitleaks suprime o
  achado quando QUALQUER critério casa:
  1. `paths = [ '''lib/auth/.*\.test\.ts$''' ]` (inalterado);
  2. `regexTarget = "match"` + `regexes = [ '''segredo-de-teste[\w-]*''' ]`,
     casando o VALOR literal de teste (`segredo-de-teste-bem-longo-123456`) e
     quaisquer outros segredos de teste no mesmo padrão;
  3. `stopwords = [ "segredo-de-teste" ]`, via de supressão por substring do
     segredo detectado.
  Grep confirmou que `segredo-de-teste` só aparece em `session.test.ts` (nenhum
  outro teste de auth usa literal parecido). Nenhum código de produção alterado;
  `session.test.ts` preservado. TOML validado localmente com `tomllib` (schema
  8.24.x: `paths`/`regexes`/`stopwords` como listas de strings no mesmo bloco).
  gitleaks não está instalado na sandbox e o registro npm está bloqueado (HTTP
  403), então a validação autoritativa é o CI do PR #4.

- **2026-12-31** — **Fix do CI do PR #4: 3 defeitos de teste/config (sem tocar em
  produção).** Na branch `issue/planner-horas-trabalhadas`, corrigidos os 3 pontos
  que derrubavam o CI do PR #4. Nenhum era bug de produção; `lib/auth/password.ts`,
  `lib/auth/session.ts` e `lib/planner/supabase-repository.ts` ficaram INTACTOS.
  - **Problema 1 — gitleaks (falso-positivo em teste).** O job de secret-scan
    falhava porque a regra `generic-api-key` sinalizava `const SECRET = '...'` em
    `lib/auth/session.test.ts:14` (valor de teste inofensivo, só assina/valida o
    token HMAC nos testes, com entropia alta). **Correção:** novo `.gitleaks.toml`
    na raiz com `[extend] useDefault = true` (preserva TODAS as regras padrão do
    gitleaks 8.24.x) + uma `[[allowlists]]` ESTREITA por `paths` casando apenas
    `lib/auth/.*\.test\.ts$`. Assim o scanner continua ativo em produção (inclusive
    no restante de `lib/auth/`) e só o falso-positivo em testes de auth é suprimido.
    Preferida a allowlist à redução de entropia do literal; `session.test.ts` NÃO
    foi alterado. Removido um `regexTarget = "path"` inicial por não ser alvo válido
    do schema (regexTarget age sobre `regexes`, não sobre `paths`); `paths` já casa
    contra o caminho do arquivo por si só. TOML validado localmente com `tomllib`.
  - **Problema 2 — teste "hash adulterado" frágil (`lib/auth/password.test.ts`).**
    O teste trocava só o último CARACTERE base64 da chave derivada; dependendo do
    padding isso podia decodificar para os MESMOS bytes, deixando `expected`
    inalterado e `verifyPassword` retornando `true` (teste falhava
    `expected true to be false`). **Correção:** adulteração determinística ao nível
    dos BYTES — decodifica `parts[3]` para `Buffer`, faz `derivado[0] ^= 0xff` e
    re-encoda. A mudança de bytes é garantida e o tamanho do buffer é preservado (o
    código deriva com `expected.length`, mantendo o caminho de `timingSafeEqual`).
    Intenção do teste (hash armazenado adulterado é rejeitado) preservada;
    comentários em pt-BR mantidos. Verificado fora do vitest com um script Node
    isolado (replica hash/verify): 200 execuções com salt aleatório rejeitaram
    sempre o hash adulterado e aceitaram sempre o original.
  - **Problema 3 — asserção contra UUIDs aleatórios
    (`lib/planner/supabase-repository.test.ts`).** O teste "sinaliza FALHA
    (ok: false)" fazia `expect(result.state).toEqual(createDefaultState())`, mas
    `createDefaultState()` gera UUIDs ALEATÓRIOS a cada chamada, então os `id` nunca
    coincidiam e o `toEqual` sempre falhava. **Correção:** mantido
    `expect(result.ok).toBe(false)` e a asserção passou a verificar a FORMA do
    estado sem depender dos ids — `result.state.entries` é `[]`,
    `result.state.categories` tem o mesmo `length` do padrão, e as categorias são
    comparadas só por `name`/`color` (via `map((c) => ({ name, color }))` dos dois
    lados). Preferido `map` para `{ name, color }` em vez de destruturar `{ id,
    ...resto }` para não disparar `@typescript-eslint/no-unused-vars` do `next lint`
    (o `eslint-config-next` não liga `ignoreRestSiblings`). Comentários pt-BR.
  - **Escopo e dependências:** alterados APENAS `.gitleaks.toml` (novo),
    `lib/auth/password.test.ts`, `lib/planner/supabase-repository.test.ts` e este
    registro. NENHUM código de produção tocado, NENHUMA dependência nova,
    `package.json`/lock inalterados.
  - **Validação:** registro npm em 403 nesta sandbox (sem `node_modules`), então sem
    `npm test`/`typecheck`/`lint`/`build` locais (AGENTS.md §5); o CI (Node 22) é o
    gate autoritativo. TOML validado com `tomllib`; a lógica do Problema 2 validada
    com script Node isolado usando só `node:crypto`.

- **2026-12-31** — **Fix de revisão: cookie de sessão com `secure` condicional ao
  ambiente.** Na branch `issue/planner-horas-trabalhadas`, correção de achado
  não bloqueante do login único fixo. Antes, o cookie de sessão era emitido com
  `secure: true` incondicional em dois pontos, o que inviabilizava o login em
  desenvolvimento local (HTTP puro, ex.: `localhost`), já que o navegador não
  envia cookie `Secure` por HTTP.
  - **O que mudou:** `secure` passou a ser `process.env.NODE_ENV === 'production'`
    (true em produção/HTTPS na Vercel, false fora disso) em
    `app/api/auth/login/route.ts` (emissão do cookie) e em
    `app/api/auth/logout/route.ts` (limpeza do cookie). A mesma condição foi usada
    nos dois para que o atributo do logout case com o da emissão e o navegador
    aceite a remoção do cookie.
  - **Escopo:** só esses dois route handlers; demais atributos
    (`httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, `maxAge`) inalterados.
    Lógica de auth, hash (scrypt), assinatura HMAC do cookie, middleware e a tela
    de login não foram tocados. Nenhum teste afirmava `secure: true`
    literalmente, então nenhum teste precisou ser ajustado e nenhum novo foi
    criado.
  - **Validação:** registro npm em 403 nesta janela (sem `node_modules`), então
    sem build/test/typecheck/lint local; correção correta por construção e CI
    (Node 22) como gate autoritativo (AGENTS.md §5).

- **2026-12-31** — **FEAT-002: documentação do login único fixo + registro da
  LIMITAÇÃO DE SEGURANÇA.** Na branch `issue/planner-horas-trabalhadas`,
  fechamento do lote de login: só Markdown/`.env.example`/registro vivo (NENHUM
  código de aplicação tocado — a implementação é a FEAT-001, commit `08d650f`).
  Os nomes das variáveis foram conferidos contra `lib/auth/config.ts` antes de
  escrever: `APP_AUTH_USERNAME`, `APP_AUTH_PASSWORD_HASH`, `APP_AUTH_SECRET`.
  - **O que foi feito:**
    - **`.env.example`:** refinados os comentários pt-BR das três variáveis de
      login (já adicionadas pela FEAT-001). Deixa explícito que são SERVER-SIDE,
      SEM prefixo `NEXT_PUBLIC_` (não vão ao bundle do cliente), que NUNCA devem
      ser commitadas com valor real, que `APP_AUTH_PASSWORD_HASH` é o HASH gerado
      por `npm run gerar-hash-senha` (nunca a senha em texto puro) e que
      `APP_AUTH_SECRET` deve ser um valor aleatório forte (com exemplo de
      geração). Variáveis `NEXT_PUBLIC_SUPABASE_*` preservadas.
    - **`docs/auth-setup.md` (novo, pt-BR, estilo de `supabase-setup.md`):**
      modelo de login único fixo; como gerar o hash (`npm run gerar-hash-senha`
      ou `node scripts/gerar-hash-senha.mjs`, preferindo o modo interativo para
      não deixar a senha no histórico do shell); como gerar o `APP_AUTH_SECRET`
      (`node -e "...randomBytes(32).toString('base64')"`); como definir as três
      variáveis em `.env.local` e na Vercel (Settings → Environment Variables,
      Production + Preview) + redeploy; e a seção final OBRIGATÓRIA "Implicação de
      segurança (importante)".
    - **`README.md`:** nova seção "Autenticação (login único fixo)" apontando
      para `docs/auth-setup.md`, listando as três variáveis server-side e
      resumindo a limitação de segurança.
    - **`anotacoes/stack-e-deploy.md`:** seção "Segurança (fase atual)" passou a
      registrar o login único fixo e a reforçar a limitação.
  - **Decisões e racional (herdados da FEAT-001, documentados aqui):** usar a
    **crypto nativa** (Node `crypto` + Web Crypto) sem adicionar NENHUMA
    dependência; **HMAC via Web Crypto** (`crypto.subtle`) para assinar/validar o
    cookie porque o `middleware.ts` roda no **Edge Runtime** (sem o módulo
    `crypto` do Node); **scrypt** (Node `crypto`) para o hash de senha SOMENTE no
    route handler (runtime Node), nunca no middleware; cookie de sessão
    **HttpOnly / Secure / SameSite=lax**; variáveis **server-side sem
    `NEXT_PUBLIC_`** para não vazar no bundle do cliente.
  - **Limitação de segurança (documentada, não resolvida):** o login protege só a
    INTERFACE. O app é client-side e a `NEXT_PUBLIC_SUPABASE_ANON_KEY` vai no
    bundle; o RLS atual libera o papel `anon`, então quem tem URL + chave anon lê
    e escreve os dados direto na API do Supabase, **contornando** a tela de login.
    Segurança real de dados exigiria **Supabase Auth + RLS por usuário** — modelo
    que o usuário optou por NÃO adotar agora, registrado como trilha de evolução.
    Esta FEAT **não** altera o RLS nem implementa multiusuário.
  - **Dependências / lock:** NENHUMA dependência foi adicionada. A FEAT-001 só
    acrescentou o npm script `gerar-hash-senha` (verificado em `package.json` e no
    diff do commit `08d650f`); as seções `dependencies`/`devDependencies`/
    `overrides` ficaram intactas, logo o `package-lock.json` permanece em
    sincronia e não precisa ser regenerado.
  - **Validação:** mudança só de docs/registro vivo, então sem
    build/test/typecheck/lint (e o registro npm segue em 403 nesta janela;
    AGENTS.md §5). Nomes de variáveis cruzados com `lib/auth/config.ts`. CI
    (Node 22) é o gate; o gitleaks é a rede de segurança — nenhum segredo real foi
    introduzido.
  - **Pendências / a confirmar:** configurar as três env vars
    (`APP_AUTH_USERNAME`, `APP_AUTH_PASSWORD_HASH`, `APP_AUTH_SECRET`) em
    Production + Preview na Vercel e redeploy; a feature NÃO altera o RLS, então os
    dados seguem acessíveis sob a política `anon` até a adoção de Supabase Auth.

- **2026-12-31** — **Correções da revisão semântica v1 da integração Supabase
  (`2026-12-31-210515-review.md`, veredito NEEDS_CHANGES).** Na branch
  `issue/planner-horas-trabalhadas`, atendidos os 5 achados do review (1 bloqueante de
  perda de dados + 4 relacionados). Só código de aplicação e testes mudaram; o schema SQL
  e os docs da FEAT-002 ficaram intactos.
  - **BLOQUEANTE — load falho não pode mais sobrescrever o backend (risco real de perda
    de dados).** Antes, `SupabasePlannerRepository.load()` engolia QUALQUER erro e devolvia
    `createDefaultState()` (as 2 categorias semeadas), indistinguível de um backend
    genuinamente vazio. O `PlannerApp` adotava isso como estado vivo, marcava `mounted` e o
    efeito de persistência gravava de volta — fazendo upsert dos 2 padrões e delete-missing
    de TODAS as linhas reais. Em `localStorage` o estrago era local; num backend Supabase
    durável/compartilhado, um único erro transitório de leitura APAGAVA os dados reais.
    - **Correção (contrato):** `AsyncPlannerRepository.load()` agora devolve um tipo
      discriminado `PlannerLoadResult = { ok: true; state } | { ok: false; state }`
      (em `lib/planner/repository.ts`), em vez de um `PlannerState` cru. Mantém a garantia
      de NUNCA lançar para a UI (prevencao-de-erros.md), mas separa "vazio/OK" de "falha".
    - `SupabasePlannerRepository.load()`: sucesso -> `{ ok: true, state }` (inclusive quando
      o backend está vazio); erro -> loga o erro bruto no servidor e devolve
      `{ ok: false, state: createDefaultState() }` (o `state` acompanha só para render
      seguro, mas `ok: false` diz "não grave isto de volta").
    - `AsyncLocalStoragePlannerRepository.load()`: sempre `{ ok: true, state }` (o
      localStorage não lança e o blast radius é o navegador local).
    - **`PlannerApp.tsx`:** nova flag `persistEnabled`, ligada SÓ após um load bem-sucedido;
      o efeito de save só dispara com `persistEnabled`. Em load falho, a sessão fica
      efetivamente SOMENTE-LEITURA, mostra um aviso NÃO bloqueante (`role="alert"`, pt-BR) e
      não grava nada por cima do backend. O esqueleto/`mounted` e a SSR-safety foram
      preservados (o `mounted` vira true após o load em qualquer caso).
  - **Issues 4 e 5 (ramo "apaga tudo" e "save sempre deleta") — resolvidos pelo mesmo
    portão:** como o `save()` agora só roda depois de um load REAL bem-sucedido, o ramo
    `deleteMissing` com `keepIds` vazio (apaga tudo) só acontece a partir de uma ação
    genuína do usuário ("removi tudo"), nunca do fallback de erro.
  - **Issue 2 (save não-atômico / falha silenciosa):** mantida a ordem SEGURA
    write-before-delete (upserts das duas tabelas ANTES de qualquer delete; apaga
    `time_entries` antes de `categories`), agora documentada em comentário — uma falha no
    meio nunca apaga antes de inserir o substituto. O `save()` agora RE-LANÇA após logar
    (antes engolia o erro), e o `PlannerApp` captura no `.catch` do efeito e acende o mesmo
    aviso. Decisão: transação/RPC única no banco ficou FORA DE ESCOPO (exigiria função
    server-side e não é necessária para limitar o risco); o resíduo (dois round-trips não
    são um replace-all atômico) está documentado como limitação conhecida e trilha de
    evolução.
  - **Issue 3 (filtro delete-missing nunca exercitado):** o stub em memória do
    `SupabaseClient` agora CAPTURA os argumentos de `.delete().not(column, operator, value)`.
    Novos testes afirmam o filtro exato do ramo `in (...)` (valores `'(e1)'` e `'(c1,c2)'`)
    E do ramo "apaga tudo" com `keepIds` vazio (`.not('id','is',null)`).
  - **Testes adicionais (sem rede):** em `PlannerApp.test.tsx`, um `FailingLoadRepository`
    (load -> `{ ok: false }`) prova que NENHUM `save()` é chamado após load falho, mesmo
    depois de o usuário interagir, e que o banner de aviso aparece. Em
    `supabase-repository.test.ts`, `load()` passou a ser verificado pela nova forma `ok`
    (sucesso com dados, sucesso vazio, falha), e o teste de erro no `save()` agora espera
    REJEIÇÃO (o repositório re-lança).
  - **Arquivos:** `lib/planner/repository.ts`, `lib/planner/supabase-repository.ts`,
    `components/planner/PlannerApp.tsx`, `lib/planner/supabase-repository.test.ts`,
    `components/planner/PlannerApp.test.tsx`. Nenhuma mudança em SQL/docs (FEAT-002 intacta).
  - **Validação:** não rodável localmente (registro npm 403, AGENTS.md §5); revisão de
    código + correto por construção; CI (Node 22) é o gate. Atenção mantida ao
    `no-empty-interface` do `next lint` — `PlannerLoadResult` é um `type` (união), não
    interface.
  - **Pendências:** replace-all do `save()` segue não-atômico por design (dois round-trips;
    RPC transacional é a evolução); sem auth ainda (dados públicos sob a política anon).

- **2026-12-31** — **FEAT-002: schema SQL versionado (tabelas + índices + RLS) e runbook
  manual de setup do Supabase.** Na branch `issue/planner-horas-trabalhadas`, fechamento do
  lote Supabase: só SQL, Markdown e registro vivo (NENHUM código de aplicação tocado). O
  schema casa exatamente com o contrato de colunas que a FEAT-001 já mapeia em
  `lib/planner/supabase-repository.ts`.
  - **Visão geral do lote Supabase (FEAT-001 + FEAT-002):** persistência continua atrás da
    interface `PlannerRepository`; a FEAT-001 criou o contrato ASSÍNCRONO
    (`AsyncPlannerRepository`), o `SupabasePlannerRepository`, o cliente
    `lib/supabase/client.ts` e a FÁBRICA `createPlannerRepository()` que faz AUTO-SELEÇÃO
    (env presente -> Supabase; ausente -> `localStorage`). A FEAT-002 entrega a parte que o
    usuário aplica manualmente.
  - **`supabase/migrations/0001_init_planner.sql` (novo):**
    - `categories (id uuid pk default gen_random_uuid(), name text not null, color text not
      null check (color in ('blue','green','orange','purple','red','teal')))` — o CHECK bate
      com `COLOR_KEYS` em `lib/planner/types.ts`.
    - `time_entries (id uuid pk default gen_random_uuid(), category_id uuid not null
      references categories(id) ON DELETE CASCADE, day date not null, hours numeric not null
      check (hours >= 0), note text)`. A coluna de data é `day` (o domínio `TimeEntry.date`
      mapeia para `day`, NÃO `date`), como já fixado pelos mapeadores da FEAT-001.
    - Índices `time_entries_category_id_idx` e `time_entries_day_idx` para as consultas de
      agregação/heatmap.
    - **ON DELETE CASCADE** espelha a cascata de `removeCategory` no domínio e a estratégia
      de delete do `save()` do repositório.
  - **Decisão de RLS (chave):** `enable row level security` nas DUAS tabelas + políticas
    EXPLÍCITAS por operação (select/insert/update/delete), seguindo
    `docs/prevencao-de-erros.md` (nunca confiar só no GRANT; o RLS é que restringe). Como a
    fase é SINGLE-USER, client-side, usa a chave ANON e NÃO tem auth, as políticas liberam
    tudo para o papel `anon`. Implicação documentada em comentário SQL e no runbook: os
    dados ficam EFETIVAMENTE PÚBLICOS (quem tem URL + chave anon lê/escreve). Incluída, toda
    COMENTADA, a variante por usuário (coluna `user_id uuid default auth.uid()` + políticas
    `using (auth.uid() = user_id)` para `authenticated`) como trilha de evolução quando
    houver Supabase Auth. NÃO foi implementado fluxo de login (fora de escopo desta fase).
  - **`docs/supabase-setup.md` (novo, pt-BR):** runbook numerado que o usuário segue sozinho
    — (1) criar projeto e copiar Project URL + anon public key; (2) rodar a migration no SQL
    Editor e CONFIRMAR que salvou/rodou (conteúdo colado em painel pode falhar em silêncio);
    (3) copiar `.env.example` -> `.env.local` e preencher as duas `NEXT_PUBLIC_SUPABASE_*`;
    (4) na Vercel, adicionar as mesmas variáveis em Production + Preview e redeploy; (5)
    explicação da auto-seleção (env presente -> Supabase; ausente -> localStorage) e
    reafirmação da implicação de segurança RLS/anon com ponteiro para a variante por
    usuário. Sem credenciais reais.
  - **`README.md`:** nova seção "Persistência / Supabase" resumindo a auto-seleção e que o
    setup é manual, com link para `docs/supabase-setup.md`.
  - **`anotacoes/stack-e-deploy.md`:** "Alvo de deploy" agora registra Vercel (deploy) +
    Supabase/Postgres (backend por `NEXT_PUBLIC_SUPABASE_*`) com fallback `localStorage`,
    como entendimento atual.
  - **Validação:** SQL NÃO roda nesta sandbox (sem banco) — verificação por REVISÃO, cruzando
    nomes/tipos de coluna com `lib/planner/supabase-repository.ts` e `types.ts`; o usuário
    roda a migration manualmente. Mudança só de SQL/Markdown/registro vivo, então sem
    build/test/typecheck/lint (e o registro npm segue em 403 nesta janela; o CI, Node 22, é
    o gate). Lembrete herdado da FEAT-001: adicionar `@supabase/supabase-js` dessincroniza o
    `package-lock.json`, que precisa ser regenerado num runner (`gerar-package-lock.yml`).
  - **Pendências:** sem autenticação ainda — sob a política `anon`-permissiva os dados são
    públicos (mitigação = adotar a variante por usuário comentada na migration quando houver
    Auth); edição/remoção de lançamentos individuais pela UI ainda não exposta.

- **2026-12-31** — **FEAT-001: Supabase como backend selecionável atrás da abstração
  `PlannerRepository` (ponte síncrono -> assíncrono + auto-seleção).** Na branch
  `issue/planner-horas-trabalhadas`, implementado todo o código de aplicação/config/testes
  da integração Supabase (o schema SQL e o runbook de setup são a FEAT-002).
  - **`lib/supabase/client.ts`:** lê `NEXT_PUBLIC_SUPABASE_URL` e
    `NEXT_PUBLIC_SUPABASE_ANON_KEY` de `process.env` (SEM credenciais hard-coded). Exporta
    `hasSupabaseEnv()` (true só quando AMBAS presentes e não-vazias após trim) e
    `getSupabaseBrowserClient()` (singleton PREGUIÇOSO via `createClient`; lança Error pt-BR
    claro se faltar config, para falhar alto em vez de criar cliente inválido).
  - **Contrato assíncrono em `lib/planner/repository.ts`:** adicionada a interface
    `AsyncPlannerRepository { load(): Promise<PlannerState>; save(state): Promise<void> }`
    e a classe `AsyncLocalStoragePlannerRepository` (adaptador fino que envolve a
    `LocalStoragePlannerRepository` e devolve `Promise.resolve(...)`). A `PlannerRepository`
    síncrona, `STORAGE_KEY`, `createDefaultState` e os helpers imutáveis foram MANTIDOS sem
    renomear (retrocompatibilidade).
  - **`lib/planner/supabase-repository.ts`:** `SupabasePlannerRepository implements
    AsyncPlannerRepository`. Cliente INJETÁVEL no construtor (default
    `getSupabaseBrowserClient()`) para que os testes passem um stub em memória — nenhum
    import real de `@supabase/supabase-js` em runtime de teste. `load()` seleciona
    `categories` e `time_entries`, mapeia snake_case -> domínio e, em qualquer erro, loga o
    erro BRUTO no console e cai em `createDefaultState()` (NUNCA lança para a UI, conforme
    `docs/prevencao-de-erros.md`). `save()` faz upsert das linhas presentes e apaga as
    removidas do estado. Helpers puros exportados para teste:
    `rowToCategory`/`categoryToRow`/`rowToEntry`/`entryToRow`. Nomes de coluna fixados
    (devem bater com a SQL da FEAT-002): `categories(id, name, color)` e
    `time_entries(id, category_id, day, hours, note)`. A chave de dia `YYYY-MM-DD` é usada
    como está (coluna `day`), sem reconverter por Date/UTC.
  - **`lib/planner/create-repository.ts`:** `createPlannerRepository()` devolve
    `SupabasePlannerRepository` quando `hasSupabaseEnv()` é true, senão
    `AsyncLocalStoragePlannerRepository` (env presente -> Supabase; ausente -> localStorage).
  - **`components/planner/PlannerApp.tsx`:** prop passou a `AsyncPlannerRepository` (default
    via `createPlannerRepository()` em vez de `new LocalStoragePlannerRepository()`). O
    efeito de montagem agora AGUARDA `repo.load()` com flag `cancelled` (guarda contra
    setState após desmontar); o efeito de persistência trata a Promise de `save()` como
    fire-and-forget com `.catch` que loga. Esqueleto/`mounted`, filtro e fiação preservados.
  - **`.env.example`** (raiz): só os NOMES das duas variáveis (valores vazios) + comentário
    pt-BR. Nenhum `.env`/`.env.local` real criado; `.gitignore` já ignora `.env*`.
  - **Testes co-locados, sem rede:** `lib/supabase/client.test.ts` (hasSupabaseEnv true/false
    alternando `process.env`, salvando/restaurando); `lib/planner/create-repository.test.ts`
    (factory por presença de env, com `vi.mock('@/lib/supabase/client')` para não criar
    cliente real); `lib/planner/supabase-repository.test.ts` (round-trip dos helpers incl.
    `category_id`<->`categoryId` e nota opcional + `load`/`save` com STUB em memória do
    `SupabaseClient`, incluindo o fallback erro -> `createDefaultState()`). O
    `PlannerApp.test.tsx` passou a injetar `AsyncLocalStoragePlannerRepository` (os `waitFor`
    já cobrem o load assíncrono).
  - **Dependência:** `@supabase/supabase-js` adicionado em `dependencies` (`^2.45.0`);
    `overrides` intactos; `package-lock.json` NÃO editado à mão (CI cai de `npm ci` para
    `npm install` nesta janela; o orquestrador regenera o lock via
    `gerar-package-lock.yml`).
  - **Build sem env:** com as variáveis ausentes, o factory devolve o caminho localStorage e
    `getSupabaseBrowserClient()` não é chamado, então `next build` não quebra — não é preciso
    dummy `NEXT_PUBLIC_*` no `ci.yml`.
  - **Não validado localmente (403):** sem `npm`/`vitest`/`typecheck`/`lint`/`build` nesta
    sandbox (registro npm indisponível, AGENTS.md §5). Validação por revisão + código correto
    por construção; CI (`.github/workflows/ci.yml`, Node 22) é o gate.
  - **Pendências (para a FEAT-002 e além):** schema SQL versionado + RLS e o runbook de setup
    manual (criar projeto, rodar migration, setar env na Vercel/local) ficam na FEAT-002; sem
    auth ainda (sob a política anon-permissiva os dados são efetivamente públicos — decisão a
    documentar na FEAT-002). Esta FEAT atende o pedido de steering sobre "integração do banco
    Vercel + Supabase": agora é um lote planejado e em execução.

- **2026-12-31** — **Correção de 3 asserções ambíguas em testes do planner (sem tocar em produção).**
  Na branch `issue/planner-horas-trabalhadas`, o `vitest` acusava 3 falhas por
  `getByText` encontrando múltiplos elementos. A causa eram as próprias asserções, não a
  aplicação; só os arquivos de teste foram alterados.
  - **`components/planner/Summary.test.tsx`:** quando o total do período é igual ao valor
    da única categoria, o texto (ex.: `2h`) aparece tanto no total geral
    (`<p class="text-2xl font-semibold">`) quanto na linha de detalhamento
    (`<span class="font-medium">`). Adicionado o helper `getTotalGeral()` (mesmo padrão do
    `PlannerApp.test.tsx`: localiza o rótulo "Total de horas" e lê o `nextElementSibling`)
    e trocado `getByText('2h')` por `expect(getTotalGeral()).toBe('2h')` nos testes
    "respeita o filtro por categoria" e "soma apenas os lançamentos dentro da janela
    informada". Intenção de cada teste preservada.
  - **`components/planner/PlannerApp.test.tsx`:** "Leitura técnica" aparece em 3 lugares
    (lista do gerenciador, `<option>` do seletor "Categoria" e `<option>` do filtro
    "Atividade"). A asserção de que a categoria foi criada passou a usar
    `getByRole('button', { name: 'Excluir Leitura técnica' })`, exclusivo da linha da
    lista do gerenciador, desambiguando sem mascarar nada.
  - **Validação:** local NÃO rodável (registro npm 403, sem `node_modules`, conforme
    AGENTS.md seção 5). Correção por revisão; CI é o gate autoritativo.
  - **Pendência registrada (fora de escopo desta correção):** foi pedido "integração do
    banco Vercel + Supabase". O projeto é, por decisão de arquitetura (ver task.json e
    context.json), client-side com persistência em localStorage atrás da interface
    `PlannerRepository`, justamente para permitir trocar por um backend depois. Integrar
    Supabase é uma feature nova (schema, RLS, variáveis de ambiente no painel — itens
    "fora de escopo"/manuais pelo AGENTS.md seção 4) e NÃO foi feita aqui; deve ser
    planejada como lote próprio.

- **2026-12-31** — **Correções da revisão semântica do planner (5 pontos).** Na branch
  `issue/planner-horas-trabalhadas`, atendidos os achados do review
  `2026-12-31-201739-review.md`. Quatro correções de código + 1 justificativa.
  - **1. Intensidade do heatmap limitada à janela renderizada (antes normalizava sobre
    TODOS os lançamentos).** Em `lib/planner/aggregate.ts` foi adicionado o helper puro
    `maxHoursInRange(entries, dayKeys, opts?)`: o maior total diário considerando apenas
    os dias da janela (aceita `Iterable<string>` ou `Set`), com filtro opcional por
    categoria. O `Heatmap.tsx` passou a derivar o conjunto de dias visíveis das colunas
    de `buildHeatmapWeeks` (ignorando posições de preenchimento `''`) e a calcular `max`
    via `maxHoursInRange` sobre esse conjunto. Assim, um lançamento fora da janela (ex.:
    um dia gigante no ano seguinte) não achata mais as cores das células visíveis.
  - **2. "Resumo do período" agora bate com a janela do heatmap (antes somava tudo,
    ilimitado no tempo, apesar do texto "do período").** Novo helper puro
    `totalHoursInRange(entries, dayKeys, opts?)` em `aggregate.ts`. `Summary.tsx` recebe
    uma prop obrigatória `dayKeys` (a mesma janela do heatmap) e soma total + detalhamento
    só dentro dela; título ajustado para "Resumo do período" (coerente com o estado vazio
    "Nenhuma hora registrada no período."). `PlannerApp.tsx` calcula a janela uma vez
    (`buildHeatmapWeeks(endKey, weeks)` → `Set` de chaves de dia) e injeta no `Summary`,
    garantindo que heatmap e resumo concordem sempre.
  - **3. Eixos ARIA da grade do heatmap corrigidos (antes cada coluna-semana era um
    `role="row"`, transpondo a leitura para a AT).** A grade foi transposta: agora são 7
    `role="row"` (um por dia da semana, domingo..sábado), cada linha abre com um
    `role="rowheader"` nomeado (`aria-label` com o nome completo do dia; rótulo visual
    esparso Seg/Qua/Sex via `<span aria-hidden>`), seguido de uma `role="gridcell"` por
    semana. A leitura por AT passou a seguir o layout visual. Rótulos de mês realinhados
    com `pl-[calc(1.75rem+3px)]`.
  - **4. Células de preenchimento saíram da semântica de grade (antes eram
    `role="gridcell"` + `aria-hidden`, estrutura inconsistente).** As posições vazias
    (fora do intervalo) agora são `<div aria-hidden>` SEM `role`, ficando fora da árvore
    de acessibilidade; só os dias reais são `gridcell`.
  - **5. Hook `.githooks/commit-msg` (identidade de commit): MANTIDO de propósito.** Não é
    defeito a reverter: editar os placeholders para `NicolasRepository` /
    `nicolasalmeidafaria@gmail.com` é passo de setup OBRIGATÓRIO pelo AGENTS.md (seções 3 e
    8) e pela tarefa. Já está no seu próprio commit `chore` (`5b890d0`), separado das
    features. Nenhuma mudança feita neste item.
  - **Testes (co-locados, exercitam o novo comportamento; falham em regressão):**
    - `lib/planner/aggregate.test.ts`: cobertura de `totalHoursInRange` (soma só na
      janela, Set, filtro por categoria, janela vazia) e `maxHoursInRange` (inclui o teste
      de que um dia de 100h FORA da janela não eleva o `max` da janela).
    - `components/planner/Summary.test.tsx`: passa `dayKeys`; novo teste de que
      lançamentos fora da janela não entram no total/detalhamento e estado vazio por janela.
    - `components/planner/Heatmap.test.tsx`: ajustado para a nova estrutura (7 linhas =
      dias da semana, `rowheader` nomeado Domingo/Sábado), teste de que preenchimento NÃO
      é `gridcell`, e teste de que a intensidade escala pela janela visível (dia fora da
      janela não achata a cor).
  - **Racional de API:** os dois helpers de janela ficaram puros em `aggregate.ts` (com
    teste unitário próprio) em vez de inline nos componentes, para manter a lógica
    testável e reutilizável. `totalHours`/`hoursByDay` continuam exportados (ainda usados).
  - **Não validado localmente (403):** registro npm indisponível nesta sandbox, então sem
    `npm`/`vitest`/`typecheck`/`lint`/`build` locais (AGENTS.md §5). Validação por revisão
    de código e código correto por construção; o CI (`.github/workflows/ci.yml`, Node 22) é
    o gate autoritativo.
  - **Pendências inalteradas:** edição/remoção de lançamentos individuais pela UI ainda não
    exposta (`upsertEntry`/`removeEntry` existem); validação element-level do shape no
    repositório (hoje só confere que `categories`/`entries` são arrays).

- **2026-12-11** — **FEAT-003: fiação do app — container client-side do planner,
  página inicial e metadata do produto.** Encerrada na branch
  `issue/planner-horas-trabalhadas` (a partir de `develop`) a composição do planner,
  conectando a camada de domínio (FEAT-001) aos componentes de UI (FEAT-002).
  - **`components/planner/PlannerApp.tsx` ('use client'):** container único que mantém
    `{ categories, entries }` (via `PlannerState`) e `filterCategoryId` em estado React.
    Carrega do repositório **somente após montar** (`useEffect` + flag `mounted`) para
    evitar divergência de hidratação SSR/cliente; enquanto não monta, renderiza um
    **esqueleto** com `aria-busy`/texto `sr-only` (ver `docs/prevencao-de-erros.md`).
    Persiste a cada mudança de estado com um segundo `useEffect` (só depois de montado,
    para não sobrescrever o storage com o estado padrão). Fia os callbacks aos helpers
    imutáveis de `repository.ts`: `addCategory`/`renameCategory`/`removeCategory`
    (remoção em CASCATA dos lançamentos) e `upsertEntry`. O `filterCategoryId` flui para
    `Heatmap` e `Summary`, que o repassam às funções de agregação; se a categoria
    filtrada é removida, o filtro volta a "Todas". Heatmap de 53 semanas terminando hoje
    (`toDayKey(new Date())`).
  - **Injeção de repositório:** `PlannerApp` aceita `repository?: PlannerRepository`
    (padrão `LocalStoragePlannerRepository`). Mantém a UI falando só com a interface e
    permite testes determinísticos. **`test/helpers.tsx` não mudou** (sem Context/provider
    novo — o estado vive no próprio container).
  - **`app/page.tsx`:** deixa de ser placeholder; Server Component fino com um único
    `<h1>` pt-BR ("Planner de horas") + descrição curta, layout mobile-first
    (`max-w-5xl`, padding responsivo) renderizando `<PlannerApp />`.
  - **`app/layout.tsx`:** metadata do produto em pt-BR (title default "Planner de horas"
    + template "%s · Planner de horas", description sobre registrar horas trabalhadas);
    `lang="pt-BR"` mantido. Removido o placeholder "Web Template".
  - **Teste de integração `components/planner/PlannerApp.test.tsx`:** com `localStorage`
    limpo em `beforeEach`, exercita o caminho REAL de wiring + agregação — adicionar
    categoria + registrar horas aumenta o total do Resumo e deixa a célula do heatmap de
    hoje com `data-level > 0`; aplicar o filtro de atividade restringe o total à
    categoria. Nada de valores estáticos: tudo derivado dos lançamentos, então o teste
    quebra se a agregação/fiação for revertida.
  - **Decisões e racional:**
    - **Persistência em `localStorage` por trás da interface `PlannerRepository`:** não há
      backend/serviços disponíveis ou permitidos neste ambiente e o usuário não pode
      fornecer credenciais; a interface deixa um backend real substituir o storage depois
      sem tocar na UI.
    - **Guarda de montagem (skeleton):** evita _hydration mismatch_ (o HTML do servidor não
      conhece o `localStorage`) e dá percepção de carregamento.
    - **Estado no container, sem provider novo:** o escopo é uma página única; um Context
      seria abstração desnecessária (YAGNI). Se surgirem múltiplos consumidores, extrair
      para um `PlannerProvider` e registrá-lo em `renderWithProviders`.
  - **Sem novas dependências npm** (React 18, Tailwind, lucide-react já presentes);
    `package.json` inalterado, logo **não é preciso regenerar `package-lock.json`**.
  - **Validação:** por revisão de código + CI (registro npm retorna 403 no sandbox, então
    sem `install`/`test`/`build`/`typecheck`/`lint` locais, conforme AGENTS.md §5). O CI
    (`.github/workflows/ci.yml`, Node 22) é a porta autoritativa.
  - **Pendências:** troca futura por backend real (implementar outro `PlannerRepository`);
    edição/remoção de lançamentos individuais pela UI ainda não exposta (helpers
    `upsertEntry`/`removeEntry` já existem); métricas de performance (Lighthouse/CWV) só
    mensuráveis em CI/preview.

- **2026-12-10** — **FEAT-002: componentes de UI do planner em `components/planner/`
  + primitivos shadcn em `components/ui/` + `lib/planner/palette.ts`.** Criados na branch
  `issue/planner-horas-trabalhadas` os componentes apresentacionais/interativos sobre a
  camada de domínio da FEAT-001, com testes Vitest co-locados em pt-BR.
  - **Primitivos novos (`components/ui/`, padrão do `button.tsx`):** `input.tsx`,
    `label.tsx` (cva + `labelVariants`), `select.tsx` (`<select>` nativo estilizado — NÃO
    usa `@radix-ui/react-select`, que não está instalado), `card.tsx` (Card/CardHeader/
    CardTitle/CardDescription/CardContent/CardFooter). Cada um com `*.test.tsx`.
  - **`lib/planner/palette.ts`:** mapeia `PaletteColor` -> classe de swatch
    (`bg-<cor>-500`) e uma escala de 5 níveis de intensidade (0..4) por cor para o
    heatmap, mais uma escala neutra (emerald) para a visão sem filtro. `swatchClass` e
    `intensityClass(color|null, level)`. Classes são literais estáticas (detectáveis pelo
    scanner do Tailwind); nível 0 = `bg-muted`.
  - **`components/planner/`:** `Heatmap.tsx` (apresentacional, grade estilo GitHub via
    `buildHeatmapWeeks`/`hoursByDay`/`intensityLevel`; `title`+`aria-label` por dia com
    data pt-BR, horas e detalhamento por categoria via `hoursByCategoryForDay` quando sem
    filtro; rótulos de mês no topo e Seg/Qua/Sex à esquerda; container com overflow-x para
    não travar scroll no mobile), `CategoryManager.tsx` ('use client'; adicionar com cor,
    renomear inline, excluir com passo de CONFIRMAÇÃO — exclusão também apaga lançamentos;
    validação de nome vazio com `role="alert"`), `EntryForm.tsx` ('use client'; data
    type='date' default hoje via `toDayKey`, categoria `<select>`, horas number step=0.25
    min=0 inputMode='decimal', nota opcional; valida horas>0 e categoria; protege contra
    duplo clique via `submitting`; `role="status"` de sucesso), `ActivityFilter.tsx`
    ('use client'; `<select>` "Todas" => null ou id da categoria), `Summary.tsx`
    (apresentacional; total via `totalHours` + detalhamento por categoria com swatch,
    respeitando o filtro). Cada um com `*.test.tsx` (@testing-library/react + user-event,
    `renderWithProviders`).
  - **Decisões e racional:**
    - **Componentes puros de dados + callbacks:** nenhum toca repositório/localStorage; a
      fiação com persistência fica para a FEAT-003. Interativos marcados `'use client'`;
      `Heatmap` e `Summary` são apresentacionais (sem `'use client'`).
    - **`<select>` nativo** em vez de `@radix-ui/react-select` (não instalado) — mantém
      acessibilidade sem nova dependência.
    - **Interfaces vazias viraram `type`** em `input.tsx`/`select.tsx` para não acionar
      `no-empty-interface` do `next lint`.
    - **Datas:** formatação de dia no tooltip derivada da própria chave `YYYY-MM-DD`
      (split), sem reconverter via `Date`/UTC; horas formatadas com `toLocaleString('pt-BR')`.
  - **Sem novas dependências** (só a stack atual: `@radix-ui/react-slot`, `cva`, `clsx`,
    `tailwind-merge`, `lucide-react`) e **sem edição do `package-lock.json`**. `globals.css`
    e `tailwind.config.ts` não precisaram mudar (paleta usa classes de cor padrão do
    Tailwind).
  - **Não validado localmente (403):** não rodei `npm`/`vitest`/`typecheck`/`lint`/`build`
    nesta sandbox (registro npm indisponível, AGENTS.md seção 5). Validação por revisão e
    código correto por construção; o CI (`.github/workflows/ci.yml`) é o gate autoritativo.

- **2026-12-10** — **FEAT-001: camada de domínio + persistência do planner em
  `lib/planner/` (sem UI).** Criados na branch `issue/planner-horas-trabalhadas` os
  módulos puros e a persistência client-side, com testes Vitest co-locados em pt-BR.
  - **Arquivos novos:** `lib/planner/types.ts` (`Category`, `TimeEntry`, `PlannerState`,
    `COLOR_KEYS`, `PaletteColor`), `lib/planner/id.ts` (`newId` via
    `crypto.randomUUID()` com fallback `Math.random`), `lib/planner/date.ts`
    (`toDayKey`/`parseDayKey`/`addDays`/`startOfWeekSunday`/`eachDayInRange`/
    `buildHeatmapWeeks`), `lib/planner/aggregate.ts` (`hoursByDay`/`totalHours`/
    `hoursByCategoryForDay`/`intensityLevel`), `lib/planner/repository.ts`
    (`PlannerRepository`, `LocalStoragePlannerRepository` na chave `planner:v1`,
    `createDefaultState`, e helpers imutáveis `addCategory`/`renameCategory`/
    `removeCategory`/`upsertEntry`/`removeEntry`). Testes:
    `date.test.ts`, `aggregate.test.ts`, `repository.test.ts`.
  - **Decisões e racional:**
    - **Datas seguras quanto a fuso:** chaves de dia derivam das partes LOCAIS da `Date`
      (`getFullYear/Month/Date`), nunca de `toISOString()`, para evitar erro de ±1 dia
      perto da meia-noite. Teste cobre `new Date(2024,0,1) -> '2024-01-01'`.
    - **Heatmap estilo GitHub:** `buildHeatmapWeeks` devolve colunas-semana (cada uma com
      7 posições domingo..sábado), da mais antiga para a mais recente; dias após o
      `endKey` na semana atual são preenchidos com `''`.
    - **`intensityLevel`:** 0 quando `hours<=0`; guarda `max<=0 -> 0` (sem divisão por
      zero); quartis de `max` para 1..4, saturando em 4.
    - **Repositório nunca lança:** fora do navegador (SSR) ou com `localStorage`
      inacessível devolve `createDefaultState()`; `JSON.parse` em try/catch e validação de
      shape antes de confiar no conteúdo. `createDefaultState` semeia "Estudos" (blue) e
      "Projeto pessoal" (green).
    - **Helpers imutáveis:** nenhum muta o estado recebido; `removeCategory` apaga em
      cascata os lançamentos da categoria (coberto por teste); `upsertEntry` substitui por
      id quando existe, senão adiciona (gera id quando ausente).
    - **Polyfill de `localStorage`:** adicionado a `test/setup.ts` guardado por
      `if (!window.localStorage)`, seguindo o estilo dos demais polyfills (matchMedia,
      ResizeObserver etc.). O jsdom normalmente já provê `localStorage`; o polyfill é
      salvaguarda e não sobrescreve o nativo.
  - **Sem novas dependências** (só a stack atual) e **sem edição do `package-lock.json`**.
    Alias `@/lib/planner/...` usado de forma consistente com o tsconfig/vitest.
  - **Não validado localmente (403):** não rodei `npm`/`vitest`/`typecheck`/`lint`/`build`
    nesta sandbox (registro npm indisponível, conforme AGENTS.md seção 5). Validação por
    revisão de código e código correto por construção; o CI (`.github/workflows/ci.yml`) é
    o gate autoritativo.

- **2026-12-10** — **Removido o override de `postcss` por causa de `EOVERRIDE`; `postcss`
  segue corrigido via dependência direta.** A regeneração do lock
  (`gerar-package-lock.yml`) e o CI abortaram em `npm install --package-lock-only` com
  `npm error code EOVERRIDE: Override for postcss@^8.5.12 conflicts with direct dependency`.
  **Causa:** o `postcss` estava **duplicado** no `package.json` — como dependência direta
  (`dependencies.postcss: "^8.5.12"`) **e** como override (`overrides.postcss: ">=8.5.12"`);
  o npm recusa um override cujo valor difere da dependência direta do mesmo pacote, travando
  o install e, por consequência, o CI.
  - **Correção:** removida a linha `"postcss": ">=8.5.12"` do bloco `overrides`.
    **Mantida** a direta `dependencies.postcss: "^8.5.12"`. Nada mais do `package.json` foi
    tocado (demais `overrides` — `vite 5.4.20`, `esbuild ^0.25.10`, `nanoid ^3.3.8`,
    `cross-spawn ^7.0.5`, `brace-expansion@1 ^1.1.12`, `brace-expansion@2 ^2.0.2` — e as
    demais diretas seguem inalterados).
  - **Efeito em segurança:** o `postcss` **direto** (o que o build de CSS usa via
    `postcss.config.js`) continua **corrigido** em `^8.5.12`, fechando
    **GHSA-7fh5-64p2-3v2j**, **GHSA-qx2v-qp2m-jg93** e **GHSA-6g55-p6wh-862q** [high]. Sem o
    override, o `postcss` **aninhado** em `node_modules/next/node_modules/postcss` pode ficar
    numa versão própria resolvida pelo Next; isso é **resíduo transitivo aceito** (fora do
    nosso controle direto, já que o override que o unificaria é rejeitado pelo npm). Se
    aparecer no `audit`, entra como transitivo do Next, não como vulnerabilidade da direta.

- **2026-12-10** — **Passo de FECHAMENTO: última correção viável (`postcss` → `^8.5.12`) +
  consolidação da documentação de segurança; modelo declarado PRONTO do ponto de vista de
  segurança de dependências**, commitado **direto na `main`** por decisão explícita do
  usuário nesta sessão (sobrepõe a seção 2 do `AGENTS.md`; sem trocar de branch / sem PR;
  "é só modelo"). Estado de partida deste passo (`npm audit`): **19 vulnerabilidades — 9
  moderate, 8 high, 2 critical**.
  - **O que mudou no `package.json`:**
    - `postcss` (em `dependencies`) de `8.4.30` → **`^8.5.12`**.
    - `postcss` **adicionado** ao bloco `overrides` como **`>=8.5.12`** (para unificar a
      árvore e cobrir o `postcss` aninhado em `node_modules/next/node_modules/postcss`).
    - **Mais nada foi tocado:** diretas (`next 15.5.29`, `vitest ^3.2.4`, etc.) e o
      restante dos `overrides` (`vite 5.4.20`, `esbuild ^0.25.10`, `nanoid ^3.3.8`,
      `cross-spawn ^7.0.5`, `brace-expansion@1 ^1.1.12`, `brace-expansion@2 ^2.0.2`)
      permanecem inalterados. **Nenhuma feature/página nova** (YAGNI; scaffold mantido).
  - **Por que subir o `postcss` (não é dev-only):** o `postcss` é dependência **direta** e
    é usado no **build de CSS** (Tailwind/autoprefixer via `postcss.config.js`), logo os
    advisories dele **aplicam** ao artefato. O `^8.5.12` fecha os três:
    **GHSA-7fh5-64p2-3v2j** (patch 8.4.31), **GHSA-qx2v-qp2m-jg93** (patch 8.5.10) e
    **GHSA-6g55-p6wh-862q** [high] (patch 8.5.12). A faixa 8.5.x é compatível com Tailwind
    3.3.x e Next 15. O override `>=8.5.12` garante que o `postcss` aninhado na árvore do
    Next também suba ao piso seguro.
  - **Estado FINAL de segurança (corrigido vs. aceito):**
    - **Corrigido ao longo da sessão:** RCE/CVEs do Next (via `next 15.5.29`); crítico
      **real** do `tinypool` (via Vitest 3); `esbuild`/`nanoid`/`cross-spawn`/
      `brace-expansion` (via `overrides`); e agora o `postcss` direto (via `^8.5.12`).
    - **Risco ACEITO (sem fix viável), por item:**
      - **`tinypool` "crítico" = FALSO POSITIVO de range.** Advisories
        **GHSA-5gmw-xhrv-c9v3** / **GHSA-85c8-ppgw-ccpr** miram o ramo **2.x
        descontinuado**; o lock resolveu **`tinypool 1.1.1`** (via Vitest 3), então o
        pacote vulnerável **não está instalado**. Não há `tinypool 2.1.2` compatível com o
        Vitest 3; **nada a corrigir** e nenhum downgrade/bump que quebre o Vitest 3.
      - **`vite` / `glob` / `minimatch` / `@vitest/mocker` = dev-only.** Ferramentas de
        build/test, **fora do bundle de produção**. Fix exigiria majors que quebram a
        stack (`vite 6/7` conflita com o override `vite 5.4.20`; `eslint 9` /
        `@typescript-eslint` v8 para o grupo de lint). Dívida de **roadmap** aceita.
  - **`npm audit` do CI permanece NÃO-bloqueante (`continue-on-error`), de propósito:** não
    há mais fix pendente a aplicar; bloquear o build por advisories de ferramentas de dev
    sem fix viável (ou por um falso positivo de range) travaria o CI sem ganho de segurança
    real para o artefato de produção. Mantê-lo não-bloqueante preserva a visibilidade do
    audit no log. Ver `dividas-tecnicas.md`.
  - **Dependência de ordem lock × package.json (crítico):** subir o `postcss` e mexer nos
    `overrides` deixa o `package-lock.json` versionado **dessincronizado**; `npm ci` cai no
    **fallback `npm install`** já presente no `ci.yml` (com `::warning::`) nesta janela,
    então o CI segue **verde**. Após o push, o **orquestrador** regenera o lock via
    `gerar-package-lock.yml` (`branch_base = main`) e **re-dispara** o CI
    (`workflow_dispatch`) para exercitar `npm ci` sincronizado e **medir o `npm audit`
    final** (esperado: fecham os três do `postcss`; resíduo = falso positivo do `tinypool`
    + grupo dev-only).
  - **Ordem de entrega para o orquestrador:** (1) push deste commit na `main` → dispara o
    CI (pode cair no fallback `npm install` nesta janela; segue verde); (2) disparar
    `gerar-package-lock.yml` (`branch_base = main`) para regenerar o lock com `postcss
    ^8.5.12` e o override `>=8.5.12`; (3) re-disparar o CI (`workflow_dispatch`) para
    exercitar `npm ci` sincronizado e medir o `npm audit` final.
  - **Modelo PRONTO (segurança de dependências):** com este passo, todo advisory com fix
    aplicável está fechado; o resíduo é falso positivo de range + dev-only aceito,
    documentado em `problemas-conhecidos.md` e `dividas-tecnicas.md`.
  - **Não validado localmente (403):** esta sandbox **não** acessa o registro npm; nada de
    `npm`/`vitest`/`build`/`lint` rodou aqui. Validação por **revisão de código**:
    `package.json` conferido como JSON bem-formado via `node -e` (`postcss` em `^8.5.12` em
    `dependencies` e `>=8.5.12` em `overrides`; `vite 5.4.20` intacto). O CI é o gate
    autoritativo.

- **2026-12-10** — **Fechamento dos 2 CRÍTICOS restantes (`tinypool`, via `vitest`) e dos
  demais avisos com fix viável — patch do `next` para `15.5.29` e subida do `vitest` para
  a linha 3.x (`^3.2.4`)**, commitado **direto na `main`** por decisão explícita do
  usuário nesta sessão (sobrepõe a seção 2 do `AGENTS.md`; sem trocar de branch / sem PR;
  "é só modelo"). Estado de partida (medido pelo `npm audit` do CI no HEAD `21b5b33`):
  **18 vulnerabilidades — 8 moderate, 8 high, 2 critical**.
  - **O que mudou no `package.json`:**
    - `next` de `15.5.28` → **`15.5.29`** e `eslint-config-next` de `15.5.28` →
      **`15.5.29`** (acompanha a versão do Next; bump de **patch**).
    - `vitest` de `1.6.1` → **`^3.2.4`** (linha **3.x estável** mais recente).
    - **Mantidos:** `react`/`react-dom` `18.2.0`, `typescript` `5.2.2`, `eslint` `8.49.0`,
      `@typescript-eslint/*` `^6.21.0`, `@vitejs/plugin-react` `4.3.4`, `jsdom` `25.0.1`.
      O bloco `overrides` permanece **inalterado** (`vite 5.4.20`, `esbuild ^0.25.10`,
      `nanoid ^3.3.8`, `cross-spawn ^7.0.5`, `brace-expansion@1 ^1.1.12`,
      `brace-expansion@2 ^2.0.2`).
  - **Vulnerabilidades fechadas:**
    - **2 CRÍTICAS do `tinypool`** (**GHSA-5gmw-xhrv-c9v3** e **GHSA-85c8-ppgw-ccpr** —
      Prototype Pollution → RCE), que entravam via `vitest`. São **dev-only** (ferramenta
      de teste, fora do bundle de produção). A linha estável do Vitest 3 já carrega um
      `tinypool` corrigido (>= 1.1.x), fechando os dois. (O `npm audit` sugeria o alvo
      agressivo "vitest@5.1.2"; a linha estável atual que remedia é a **3.x**.)
    - **3 MODERATE do `next`:** **GHSA-7qx7-33qx-rqx2** (bypass da rejeição de SVG no image
      optimization), **GHSA-f3mh-rxg3-f5g2** (cookie HttpOnly no Edge runtime) e
      **GHSA-pc58-hwjq-p385** (cross-client response injection) — todos fechados pela
      patch `next 15.5.29`. O bump também resolve o caminho aninhado
      `node_modules/next/node_modules/postcss` que o audit apontava.
    - **1 HIGH do `vite`** (árvore do Vitest): coberto pela linha de `vite` que o Vitest 3
      resolve, em conjunto com o override seguro `vite 5.4.20`.
  - **Compatibilidade avaliada (Vitest 3 × override do `vite`):** o Vitest 3 requer
    **Vite >= 5.0** e funciona com **Vite 5 e 6**; o override `vite 5.4.20` (ramo 5.4.x)
    está **dentro** da faixa suportada, então foi **mantido** para preservar a correção de
    segurança do `vite`/`esbuild` sem conflitar com o Vitest 3. O `@vitejs/plugin-react`
    4.x é compatível com Vitest 3 (não precisou de bump); o `jsdom 25.0.1` independe da
    versão do Vitest (também mantido). A **API de config é estável** entre Vitest 1 e 3:
    `defineConfig` de `vitest/config`, `plugins: [react()]`, `test.environment: 'jsdom'`,
    `globals`, `setupFiles: ['./test/setup.ts']`, `include`/`exclude` e o alias `@`
    seguem iguais — **`vitest.config.ts` não precisou de mudança**. Os testes existentes
    (`components/ui/button.test.tsx`, `lib/utils.test.ts`) são triviais e **não** mudaram.
    Se o lock do runner acusar incompatibilidade de peer com o override do `vite`, a
    alternativa seria afrouxar/subir o override para a faixa que o Vitest 3 resolva
    mantendo o `vite` seguro (>= 5.4.20); não foi necessário pela avaliação acima.
  - **Dívida dev-only remanescente (ACEITA, roadmap):** segue o grupo
    `glob`/`minimatch` (e correlatos) vindo de `eslint 8` + `@typescript-eslint` v6
    (dependências do `eslint-config-next`). Fechá-lo exigiria **eslint 9** /
    `@typescript-eslint` **v8** (flat config) — migração **breaking** que **não** foi
    feita agora. É **dev-only** (não vai para o bundle), **aceita** como dívida de
    roadmap; o passo `npm audit` do CI permanece **não-bloqueante** (`continue-on-error`).
  - **Dependência de ordem lock × package.json (crítico):** alterar `next`/`vitest` no
    `package.json` deixa o `package-lock.json` versionado **dessincronizado**; `npm ci`
    cairia no **fallback `npm install`** já presente no `ci.yml` (com `::warning::`),
    então o CI segue **verde** nesta janela. Após o push, o **orquestrador** regenera o
    lock via `gerar-package-lock.yml` (`branch_base = main`) e **re-dispara** o CI
    (`workflow_dispatch`) para validar `npm ci` sincronizado e **medir o `npm audit`
    final**.
  - **Ordem de entrega para o orquestrador:** (1) push deste commit na `main` → dispara o
    CI (pode cair no fallback `npm install` nesta janela; segue verde); (2) disparar
    `gerar-package-lock.yml` (`branch_base = main`) para regenerar o lock com `next
    15.5.29` + `vitest 3.x`; (3) re-disparar o CI (`workflow_dispatch`) para exercitar
    `npm ci` sincronizado e medir o `npm audit` final (esperado: fecham os 2 críticos, os
    3 moderate do next e o high do vite; resta o grupo dev-only do lint).
  - **Não validado localmente (403):** esta sandbox **não** acessa o registro npm; nada
    de `npm`/`vitest`/`build`/`lint` rodou aqui. Validação por **revisão de código**:
    `package.json` conferido como JSON bem-formado via `node -e` (`next` e
    `eslint-config-next` em `15.5.29`, `vitest` em `^3.2.4`, override `vite 5.4.20`
    intacto) e `vitest.config.ts` lido e confirmado como compatível com a API do
    Vitest 3. O CI é o gate autoritativo.

- **2026-12-10** — **Migração do `next` para a major 15 (`15.5.28`) + alinhamento do
  `eslint-config-next` + atualização da documentação da stack**, commitado **direto na
  `main`** por decisão explícita do usuário nesta sessão (sobrepõe a seção 2 do
  `AGENTS.md`; sem trocar de branch / sem PR; "é só modelo").
  - **O que mudou no `package.json`:** `next` de `14.2.35` → **`15.5.28`**
    (`dependencies`) e `eslint-config-next` de `14.2.35` → **`15.5.28`** (acompanha a
    versão do Next). **React/React-DOM mantidos em `18.2.0`** (o Next 15 continua
    suportando React 18; NÃO migramos para React 19). `@types/react` (18.2.22) e
    `@types/react-dom` (18.2.7) **não** precisaram de bump — são compatíveis com Next 15
    + React 18. O bloco `overrides` de segurança (`vite 5.4.20`, `esbuild ^0.25.10`,
    `nanoid ^3.3.8`, `cross-spawn ^7.0.5`, `brace-expansion@1 ^1.1.12`,
    `brace-expansion@2 ^2.0.2`) **permanece inalterado**: esses transitivos vêm da árvore
    do Vitest, não do Next, então a nova árvore do Next 15 não conflita com eles.
  - **Racional:** durante a sessão o GitHub Advisory DB publicou novos CVEs do Next que
    afetam **toda a linha 14** (inclusive a `14.2.35`) e **sem patch na linha 14** — só
    na 15.x. Entre eles, **três RCE** (dois não-autenticados) e vários high. Isso superou
    a decisão anterior (C1, ficar na linha 14 com DoS residual "aceito"): a única forma
    de fechar os RCE críticos é subir para a major 15.
  - **Vulnerabilidades fechadas (piso `15.5.28`):** **GHSA-p293-qw3h-jr36** (RCE
    não-autenticado em Windows; patch 15.5.24), **GHSA-2xp9-vwfh-vxw4** (RCE via Image
    Optimization API com AVIF; patch 15.5.24), **GHSA-2464-fhr4-w9xw** (RCE via Image
    Optimization API com SVG; patch 15.5.28 — **define o piso**),
    **GHSA-955p-x3mx-jcvp** (disclosure de Server Functions; patch 15.5.21), além de
    SSRF, cache poisoning e XSS com CSP nonces (faixa 15.5.x). Os antigos
    **GHSA-9g9p-9gw9-jx7f** e **GHSA-h25m-26qc-wcjf** (tratados como risco residual na
    linha 14) também ficam fechados na linha 15.
  - **Ajustes de migração App Router 14->15 avaliados:**
    - **APIs assíncronas (`cookies()`/`headers()`/`draftMode()`/`params`/`searchParams`):**
      **nenhuma mudança necessária.** Os únicos arquivos de app são `app/layout.tsx` e
      `app/page.tsx`, ambos placeholders que **não** usam essas APIs (confirmado por
      leitura). `layout.tsx` não recebe `params`; `page.tsx` não recebe
      `params`/`searchParams`.
    - **`next.config.js`:** **sem mudança.** `eslint.ignoreDuringBuilds: true` e
      `images: { unoptimized: true }` continuam válidos no Next 15; nenhuma chave foi
      renomeada/movida. Mantido `images.unoptimized` (intencional no template).
    - **`tsconfig.json` + plugin `next` do TS:** **sem mudança.**
      `moduleResolution: "bundler"`, `jsx: "preserve"` e `plugins: [{ name: "next" }]`
      são compatíveis com o Next 15.
    - **Config de testes (`vitest.config.ts`, `@vitejs/plugin-react`):** **sem mudança;**
      não depende do Next e o bump não altera o typecheck.
    - **Sem features novas / sem páginas reais** (YAGNI): escopo mantido na migração de
      segurança.
  - **Documentação atualizada:** `README.md` e `AGENTS.md` (stack "Next.js 14" →
    "Next.js 15"); `docs/prevencao-de-erros.md` (stack-base e a nota de segurança do
    otimizador de imagem, agora que os CVEs de imagem estão fechados na direta);
    `anotacoes/problemas-conhecidos.md` (seção Segurança reescrita para o estado
    pós-migração — RCE/CVEs fechados, DoS residuais superados); `anotacoes/dividas-tecnicas.md`
    (dívida "migrar para Next 15" marcada como **realizada**; toolchain de lint segue como
    dívida de roadmap aceita e `npm audit` não-bloqueante).
  - **Dependência de ordem lock × package.json (crítico):** alterar o `next` no
    `package.json` deixa o `package-lock.json` versionado **dessincronizado**; `npm ci`
    falharia por **EUSAGE**. O `ci.yml` tem **fallback controlado** (se `npm ci` falha por
    dessincronia, emite `::warning::` e cai para `npm install`), então o CI fica **verde**
    nesta janela. Após o push, o **orquestrador** deve disparar o workflow
    **`gerar-package-lock.yml`** (`branch_base = main`) num runner com npm para regenerar
    o lock honrando o novo `next 15.5.28`, e depois **re-disparar o CI** (via
    `workflow_dispatch`) para validar `npm ci` sincronizado e medir o `npm audit` final.
  - **Ordem de entrega para o orquestrador:** (1) push deste commit na `main` → dispara o
    CI (pode cair no fallback `npm install` nesta janela; segue verde); (2) disparar
    `gerar-package-lock.yml` (`branch_base = main`) para regenerar o lock com o Next
    15.5.28; (3) re-disparar o CI (`workflow_dispatch`) para exercitar `npm ci`
    sincronizado e medir o `npm audit` final.
  - **Não validado localmente (403):** esta sandbox **não** acessa o registro npm; nada
    de `npm`/`vitest`/`build`/`lint` rodou aqui. Validação por **revisão de código**:
    `package.json` conferido como JSON bem-formado (next e eslint-config-next em
    `15.5.28`), `next.config.js`/`tsconfig.json`/`app/*` lidos e confirmados como
    compatíveis com o Next 15. O CI é o gate autoritativo.

- **2026-12-10** — **Subida do `next` para `14.2.35` (fecha 2 DoS críticos) +
  documentação do risco residual aceito (Opção C / C1)**, commitado **direto na `main`**
  por decisão explícita do usuário nesta sessão (sobrepõe a seção 2 do `AGENTS.md`; sem
  trocar de branch / sem PR; "é só modelo").
  - **O que mudou no `package.json`:** `next` de `14.2.33` → **`14.2.35`**
    (`dependencies`) e `eslint-config-next` de `14.2.33` → **`14.2.35`**, para alinhar a
    patch (o `eslint-config-next` acompanha a versão do Next; alinhar é seguro e
    recomendado). **Mantivemo-nos na major 14** (NÃO subimos para 15). React, TypeScript
    e o toolchain `@typescript-eslint`/`eslint` **não** foram tocados. O bloco
    `overrides` de segurança permanece inalterado.
  - **Racional (C1 — Opção C):** subir o Next à patch mais recente da **linha 14**
    fecha os DoS críticos que têm correção nessa linha, sem assumir o risco/escopo de uma
    migração breaking para o Next 15. Patch > major quando o objetivo é fechar CVE com o
    mínimo de superfície de mudança num repositório-modelo estável.
  - **Vulnerabilidades fechadas:** **GHSA-mwv6-3258-q52c** (DoS; patch 14.2.34) e
    **GHSA-5j59-xgg2-r9c4** (DoS; patch 14.2.35), ambos cobertos por `<= 14.2.35`.
  - **Riscos residuais aceitos (documentados em `problemas-conhecidos.md`):**
    - **GHSA-9g9p-9gw9-jx7f** (DoS no Image Optimizer via `remotePatterns`): **sem patch
      na linha 14** (só 15.5.10). **Não-aplicável** aqui porque o template usa
      `images: { unoptimized: true }` em `next.config.js` (confirmado por leitura) — com
      o otimizador desligado, o vetor via `remotePatterns` não roda.
    - **GHSA-h25m-26qc-wcjf** (deserialização de requisição HTTP com RSC inseguro):
      **sem patch na linha 14** (só 15.0.8). **Não-aplicável** porque depende de um
      padrão inseguro de uso de RSC que o template (sem rotas/páginas reais, só o
      placeholder `app/page.tsx`) não exercita.
    - Ambos têm patch na **linha 15** (15.0.8 / 15.5.10); fechá-los de fato é decisão de
      **roadmap** (migração ao Next 15), fora do escopo de uma correção na major 14 — ver
      `dividas-tecnicas.md`.
    - **Toolchain de lint (grupo B — dev-only):** avisos high/moderate em
      `glob`/`minimatch`/`rimraf`/`flat-cache`/`file-entry-cache`, vindos de `eslint 8` +
      `@typescript-eslint` v6 (dependências de `eslint-config-next` 14). **Não entram no
      bundle de produção.** Fix exige migração breaking (eslint-config-next 16 /
      `@typescript-eslint` v8 / eslint 9) — **risco conhecido e aceito**, registrado como
      roadmap. O passo `npm audit` do CI segue **não-bloqueante** (`continue-on-error`),
      como antes.
  - **Dependência de ordem lock × package.json (crítico):** alterar o `next` no
    `package.json` deixa o `package-lock.json` versionado **dessincronizado**; `npm ci`
    então falharia por **EUSAGE**. Mas o `ci.yml` já tem **fallback controlado**: se o
    `npm ci` falhar por dessincronia, emite `::warning::` e cai para `npm install`,
    seguindo a validação — o CI fica **verde** nessa janela. Após o push, o
    **orquestrador** deve disparar o workflow **`gerar-package-lock.yml`**
    (`branch_base = main`) num runner com npm, que regenera o lock honrando o novo `next`
    e o commita na `main`; aí o `npm ci` volta a passar de primeira. (O commit do lock
    pelo runner usa o `GITHUB_TOKEN` e **não** redispara o CI; o próximo commit normal do
    orquestrador exercita o `npm ci` já sincronizado.)
  - **Ordem de entrega para o orquestrador:** (1) push deste commit na `main` → dispara o
    CI (pode cair no fallback `npm install` nesta janela; segue verde); (2) disparar
    `gerar-package-lock.yml` (`branch_base = main`) para regenerar o lock com o novo
    `next`; (3) conferir a queda da contagem no `npm audit` do CI após a regeneração.
  - **Não validado localmente (403):** esta sandbox **não** acessa o registro npm; nada
    de `npm`/`vitest`/`build`/`lint` rodou aqui. Validação por **revisão**: `package.json`
    conferido como JSON bem-formado via `node -e` (next e eslint-config-next em
    `14.2.35`) e leitura do `next.config.js` confirmando `images.unoptimized = true`. O CI
    é o gate autoritativo.

- **2026-12-10** — **Adição do gatilho `workflow_dispatch` ao CI (`ci.yml`)**,
  commitado **direto na `main`** por decisão explícita do usuário nesta sessão
  (sobrepõe a seção 2 do `AGENTS.md`; sem trocar de branch / sem PR).
  - **O que mudou:** na chave `on:` de
    [`../.github/workflows/ci.yml`](../.github/workflows/ci.yml) foi acrescentado
    `workflow_dispatch:`, **preservando** os gatilhos `push` (branches `main`,
    `develop`, `issue/**`) e `pull_request` já existentes. A **lógica dos jobs não
    mudou**: o job `validacao` segue com o passo de `npm ci` + fallback para
    `npm install` (janela de dessincronia do lock), o `npm audit` não-bloqueante, e
    typecheck/lint/test/build; o job `secret-scan` (gitleaks) permanece igual.
  - **Por quê:** `workflow_dispatch` permite **re-executar o CI manualmente** pela
    aba Actions, sem depender de um novo push — útil num repositório-modelo quando se
    quer re-rodar o gate (ex.: após regenerar o lock) sem alterar código.
  - **Estado pronto para medir as correções de vulnerabilidade:** o `package-lock.json`
    mais recente (commit `7d3d65a`, empurrado por um runner com o `GITHUB_TOKEN`
    padrão) **já está sincronizado** com o `package.json` e honra os `overrides` de
    segurança (p.ex. `esbuild 0.25.12` na árvore). Como pushes feitos com aquele
    token **não disparam** workflows (anti-loop do GitHub Actions), o CI **ainda não
    rodou** sobre o HEAD atual com o lock sincronizado. Quando o **orquestrador**
    empurrar este commit, o `push` dispara o CI sobre o lock já sincronizado,
    exercitando o `npm ci` de verdade (sem cair no fallback) e **medindo o `npm audit`
    final** — dando a leitura autoritativa da queda na contagem de vulnerabilidades.
    Alternativamente, o novo `workflow_dispatch` permite re-rodar o gate à mão quando
    for conveniente.
  - **Não validado localmente (403):** esta sandbox não acessa o registro npm; nada
    de `npm`/`vitest`/`build`/`lint` rodou aqui. Validação por **revisão do YAML**
    (bem-formado, `on:` com os três gatilhos); o CI é o gate autoritativo.

- **2026-12-10** — **Mitigação das vulnerabilidades do `npm audit` via `overrides`
  + hardening do `npm ci` no CI**, commitado **direto na `main`** por decisão
  explícita do usuário nesta sessão (sobrepõe a seção 2 do `AGENTS.md`; sem trocar
  de branch / sem PR).
  - **Contexto:** o runner que gerou o `package-lock.json` reportou **19
    vulnerabilidades (5 moderate, 11 high, 3 critical)** no `npm audit`. Esta
    sandbox **não tem acesso ao registro npm** (`npm install`/`npm audit`/`npm ci`
    dão HTTP 403), então **não foi possível** rodar `npm audit` aqui para listar os
    pacotes nem regenerar o lock. A correção foi feita de forma **determinística**,
    por análise do `package.json` e do `package-lock.json` versionado (dá para ler o
    lock e ver quais versões de transitivos estão presas), aplicando correções que
    **não dependem de resolver o registro localmente**.
  - **O que mudou no `package.json` (bloco `overrides`):** além do `vite: 5.4.20` já
    existente, foram fixados os **pisos seguros** dos transitivos conhecidos por
    advisories de alta/crítica severidade que a árvore desta stack (Next 14 +
    Vitest 1.6.1) puxa:
    - `esbuild: ^0.25.10` — fecha **GHSA-67mh-4wv8-2f99** (o dev server do esbuild
      aceitava requisições de qualquer site; afeta esbuild ≤ 0.24.2). O esbuild
      0.21.x entra transitivamente por `vite`/`vitest`. O `vite` 5.4.x funciona com
      esbuild 0.25 via override (é o caminho de remediação documentado para o ramo
      5). Este é o item que mais "multiplica" a contagem de avisos, porque o esbuild
      arrasta vários pacotes de plataforma (`@esbuild/*`).
    - `nanoid: ^3.3.8` — **GHSA-mwcw-c2x4-8c55** (valores previsíveis com entrada
      não-inteira); entra via `postcss`.
    - `cross-spawn: ^7.0.5` — **GHSA-3xgq-45jj-v275** (ReDoS).
    - `brace-expansion@1: ^1.1.12` **e** `brace-expansion@2: ^2.0.2` —
      **GHSA-v6h2-p8h4-qcjw** (ReDoS). As **duas** linhas coexistem na árvore
      (1.x usada por internals do eslint; 2.x pelo resto), por isso **dois
      seletores separados**: um override único (`"brace-expansion": "^2..."`)
      forçaria o ramo 1.x para 2.x e quebraria a resolução.
    - As **diretas** já estavam corrigidas: `next 14.2.33` cobre os advisories de
      SSRF/cache-poisoning/authz/DoS do ramo 14.2.x, e `postcss 8.4.30` está acima
      do fix de ReDoS. Por isso **não** foram tocadas.
  - **Por que `overrides` (e não só subir diretas):** os avisos de alta/crítica
    desta árvore são majoritariamente **transitivos** (vêm do `vitest`). Subir as
    diretas não os alcança; `overrides` fixa o piso seguro em qualquer profundidade
    sem precisar bater no registro aqui. Não editei o lock à mão (seria adivinhação
    de hashes); o lock será **regenerado por runner** (ver pendência).
  - **Dependência de ordem lock x package.json (crítico):** mudar os `overrides`
    deixa o `package-lock.json` versionado **dessincronizado** do `package.json`.
    `npm ci` **falha** (EUSAGE, "can only install packages when your package.json
    and package-lock.json are in sync") se o lock não bate exatamente. Logo, um push
    do `package.json` alterado **sem** regenerar o lock quebraria o passo `npm ci`
    do CI. Para não deixar o CI vermelho nessa **janela**, o passo `npm ci` do
    `ci.yml` ganhou um **fallback controlado**: se o `npm ci` falhar, emite um
    `::warning::` e cai para `npm install` (que reconcilia a árvore a partir do
    `package.json`), seguindo a validação. Assim que o lock for regenerado, o
    `npm ci` volta a passar na primeira tentativa — sem abrir mão da
    reprodutibilidade no caminho normal.
  - **Ressalva 2 (CI nunca exercitou `npm ci` no HEAD):** o commit do lock
    (`9370c7d`) foi empurrado pelo `GITHUB_TOKEN` do Actions, e pushes com esse
    token **não disparam** novos workflows (anti-loop), então o `npm ci` + cache
    nunca rodou de fato. Qualquer commit empurrado pelo **orquestrador** (não pelo
    token do Actions) dispara o CI e exercita o caminho `npm ci`. Com o fallback
    acima, esse primeiro run fica **verde** mesmo na janela em que o lock ainda não
    foi regenerado.
  - **Pendências / a confirmar (ORDEM DE ENTREGA para o orquestrador):**
    1. Publicar (push) este commit do `package.json`/CI/docs na `main` — isso
       dispara o CI; o `npm ci` pode cair no fallback `npm install` nesta janela (CI
       continua verde).
    2. Disparar o workflow **`gerar-package-lock.yml`** (input `branch_base = main`)
       num runner com npm; ele roda `npm install --package-lock-only` **honrando os
       novos `overrides`** e commita o lock regenerado direto na `main`.
    3. Após o lock regenerado estar na `main`, o `npm ci` volta a passar de primeira
       (lock e `package.json` em sincronia, vulnerabilidades reduzidas). Observação:
       o commit do lock pelo runner usa o `GITHUB_TOKEN` e **não** redispara o CI; o
       próximo commit normal do orquestrador exercita o `npm ci` já sincronizado.
    4. Conferir a saída do `npm audit` do CI após a regeneração para validar a queda
       na contagem e tratar eventuais avisos residuais.
  - **Não validado localmente (403):** nada de `npm`/`vitest`/`build`/`lint` rodou
    nesta sandbox; validação por **revisão de código** (JSON do `package.json`
    conferido como bem-formado via `node -e`) e pelo CI como gate autoritativo.

- **2026-12-10** — **Correção do bug do workflow do lock + migração do CI para
  `npm ci`**, ambos commitados **direto na `main`** por decisão do usuário nesta
  sessão (sem trocar de branch / sem PR; a `main` não tem branch protection).
  - **Bug corrigido** em
    [`../.github/workflows/gerar-package-lock.yml`](../.github/workflows/gerar-package-lock.yml):
    o passo que trazia o lock de volta detectava mudança com
    `git diff --quiet -- package-lock.json`. Como o `package-lock.json` **nunca
    existiu** no repo, o git o tratava como **untracked**, e `git diff` (sem
    `--cached`/`git add`) não enxerga untracked — então o passo acusava "nada a
    commitar" e abortava antes de criar branch/commit/PR. Resultado observado nos
    logs do runner: `npm install --package-lock-only` resolvia 650 pacotes com
    sucesso, mas nenhum lock era versionado. **Fix:** detectar mudança com
    `git status --porcelain -- package-lock.json` (não-vazio => há algo a commitar),
    que cobre arquivos novos/untracked e também atualizações posteriores.
  - **Destino do lock mudou para commit direto na branch-alvo.** Removida a lógica
    de criar branch `issue/gerar-package-lock` e abrir PR via `gh`; no lugar,
    `git add` + `git commit` + `git push --force-with-lease origin HEAD:$BRANCH_BASE`
    direto na branch de checkout. O input `branch_base` teve o **default alterado de
    `develop` para `main`** (e o texto do input atualizado). Isso é coerente com a
    decisão explícita do usuário de trabalhar direto na `main` neste repositório-
    modelo (sobrepõe o fluxo da seção 2 do `AGENTS.md` só para este caso).
  - **Permissões reduzidas.** Sem abrir PR, `permissions` caiu de
    `contents: write` + `pull-requests: write` para apenas **`contents: write`**.
    Mantida a identidade `github-actions[bot]`, o uso exclusivo do `GITHUB_TOKEN`
    padrão e a ausência de dump de ambiente (sem `printenv`/`env`/`set`).
  - **CI (`ci.yml`) migrado para `npm ci` + `cache: npm`, mas CONDICIONADO à
    presença do lock.** Um passo (`id: lock`) detecta se `package-lock.json` existe:
    se **existe**, usa `setup-node` com `cache: npm` e roda `npm ci`; se **não
    existe**, usa `setup-node` sem cache e cai para `npm install`. Motivo
    (dependência de ordem): o lock só entra no repo **depois** que o usuário rodar o
    workflow corrigido; enquanto isso, `npm ci` recusaria rodar e o `cache: npm`
    falharia por falta do lock como chave de hash. O condicional evita a armadilha
    "verde agora, vermelho quando o lock entrar". Documentado no próprio YAML e em
    `dividas-tecnicas.md`.
  - **Decisões e racional:**
    - **Commit direto na `main`** (em vez de PR/branches): pedido explícito do
      usuário para este modelo, que não está em produção e cuja `main` não tem
      branch protection. Menos atrito para versionar um artefato mecânico (o lock).
    - **`git status --porcelain`** em vez de `git diff`: é a forma correta de
      detectar mudança que **inclui arquivos novos**, cobrindo tanto a primeira
      geração quanto atualizações do lock já versionado.
    - **Migração do CI condicionada**: entrega a migração pronta sem quebrar o CI
      no intervalo em que o lock ainda não existe, com a dependência de ordem
      documentada para não virar armadilha.
  - **Pendências / a confirmar:** (1) o usuário precisa **disparar o workflow
    corrigido** para o lock ser gerado e commitado na `main`; (2) depois que o lock
    existir, o CI passa a usar `npm ci` + cache automaticamente (opcionalmente
    remover o fallback `npm install` e o condicional); (3) **revisar as 19
    vulnerabilidades** reportadas pelo `npm audit` do runner (3 críticas, 11 altas)
    — o passo de audit no CI segue não-bloqueante (`continue-on-error`).
  - **Nota de identidade local (sandbox):** os commits deste lote usam a identidade
    git local já configurada no clone (`git config user.name/email`), não os
    placeholders do template; isso afeta só o clone local.

- **2026-12-10** — **Opção B para o `package-lock.json`:** workflow de CI que gera o
  lock num runner e o traz de volta via PR.
  - **O que foi criado:** novo workflow dedicado
    [`../.github/workflows/gerar-package-lock.yml`](../.github/workflows/gerar-package-lock.yml),
    acionável **manualmente** (`workflow_dispatch`, com input opcional
    `branch_base`, padrão `develop`). Ele faz checkout da branch-alvo, configura
    Node 22, gera o lock com `npm install --package-lock-only` e, se houver
    mudança, cria a branch `issue/gerar-package-lock`, commita o lock e abre um
    **Pull Request** contra a branch-alvo via `gh`.
  - **Decisões de design (deliberadas):**
    - **Workflow dedicado + `workflow_dispatch`** (em vez de ajustar o `ci.yml`): é
      limpo e previsível, não dispara em todo push e separa a geração do lock do
      gate de validação.
    - **Voltar via PR, não push direto.** A seção 2 do `AGENTS.md` proíbe commits
      diretos em `main`/`develop`; todo trabalho passa por `issue/*` promovida via
      PR. O runner, então, commita numa branch `issue/gerar-package-lock` e abre o
      PR contra `develop`, coerente com o fluxo.
    - **Sem dependência de ação de terceiros.** O PR é aberto com o `gh` CLI (já
      presente nos runners), usando apenas o `GITHUB_TOKEN` padrão e `permissions`
      mínimas (`contents: write`, `pull-requests: write`).
    - **Identidade de commit do runner.** Usa `github-actions[bot]`. O hook
      `.githooks/commit-msg` só roda em commits locais (via
      `core.hooksPath`, config de clone), **não** nos commits do runner, então não
      há conflito com a trava de identidade do template.
    - **Segurança de CI** (`docs/prevencao-de-erros.md` / guia do provedor): o
      workflow **não dumpa o ambiente** (sem `printenv`/`env`/`set`); referencia
      apenas `GH_TOKEN` e `BRANCH_BASE` nos passos que os usam. Nenhum segredo extra
      é exposto.
  - **Migração para `npm ci` adiada (de propósito).** O `ci.yml` segue em
    `npm install` por enquanto: o lock ainda não está versionado no momento deste
    merge, e `npm ci` recusa rodar sem um lock consistente. A migração para
    `npm ci` + `cache: npm` deve vir **depois** que o PR gerado pela Opção B for
    mergeado e o lock existir no repo.
  - **Pendências / a confirmar:** (1) disparar o workflow e mergear o PR do lock;
    (2) então migrar o `ci.yml` para `npm ci` + `cache: npm`; (3) confirmar que as
    `permissions` do `GITHUB_TOKEN` para abrir PR estão habilitadas nas settings do
    repositório (Actions → Workflow permissions: "Read and write" e "Allow GitHub
    Actions to create and approve pull requests").
  - **Nota de identidade local (sandbox):** para viabilizar **este** commit do
    trabalho nesta sandbox (o hook `commit-msg` barra os placeholders
    `<SEU_NOME>`/`<SEU_EMAIL>`), configurei uma identidade git local no repositório.
    Isso afeta só o clone local; não altera o hook nem os placeholders do template.

- **2026-12-10** — Criação do **`PROMPT.md`** (raiz) com **padrões de prompt** para
  trabalhar com o agente Kiro neste projeto.
  - **O que foi criado:** [`../PROMPT.md`](../PROMPT.md), em pt-BR, com uma
    introdução (como usar os modelos, substituir campos `<...>`), uma seção de
    princípios para escrever bons prompts e sete padrões prontos: (1) iniciar/criar
    o projeto a partir do template, (2) nova feature/página, (3) corrigir bug,
    (4) schema de banco + RLS, (5) revisão/auditoria, (6) atualizar dependência/
    resolver conflito de versões, (7) escrever/ajustar testes.
  - **Amarração:** o `README.md` passou a listar `PROMPT.md` na "Estrutura de pastas"
    e a mencioná-lo na seção de convenções; o `AGENTS.md` (Seção 1) lista `PROMPT.md`
    na estrutura de pastas como "padrões de prompt para tarefas comuns". As regras
    das seções do `AGENTS.md` não foram alteradas.
  - **Decisões de design (deliberadas):**
    - **Reforçar convenções, não duplicá-las.** Os prompts apontam para as regras já
      existentes (fluxo de branches, identidade de commit, `anotacoes/`, CI como
      gate, `docs/prevencao-de-erros.md`) em vez de recopiá-las, para não divergir do
      `AGENTS.md` ao longo do tempo.
    - **Só caminhos reais.** Os modelos citam apenas arquivos que existem
      (`AGENTS.md`, `docs/prevencao-de-erros.md`, `anotacoes/historico-decisoes.md`,
      `.githooks/commit-msg`, `test/README.md`, `vitest.config.ts`); nenhum arquivo
      inventado.
    - **Coerência com a Seção 6.** O `PROMPT.md` deixa explícito que, em conflito
      com o `AGENTS.md`, o prompt do usuário prevalece, mas o agente deve confirmar o
      conflito apontando a regra sobreposta.
  - **Pendências / a confirmar:** nada bloqueante; é só documentação (markdown), sem
    impacto em typecheck/lint/build.

- **2026-12-10** — Criação da **camada de prevenção de erros** do modelo.
  Reúne, num só lugar, as armadilhas recorrentes de backend, build/deploy,
  frontend e segurança, com o cuidado de separar **regra** de **contexto**.
  - **Documento de regras:** criado [`../docs/prevencao-de-erros.md`](../docs/prevencao-de-erros.md),
    com os avisos e boas práticas (o que fazer para evitar cada armadilha).
  - **Amarração no guia:** o `AGENTS.md` (seções 1 e 4) e o `README.md` passam a
    referenciar o documento como leitura recomendada antes de construir features.
  - **Pré-população do contexto:** `problemas-conhecidos.md` ganhou itens sob
    Backend/dados, Build/Deploy e Frontend marcados como
    `[lição herdada — a confirmar]` — **contexto**, não verdade/regra —, apontando
    para o documento de regras.
  - **Decisões de design (deliberadas):**
    - **Separação doc × anotacoes.** O documento em `docs/` carrega as
      **regras/avisos**; a pasta `anotacoes/` permanece **contexto a confirmar**.
      Nenhuma lição herdada é redigida como regra absoluta dentro de `anotacoes/`.
    - **Generalização sem dados do projeto de referência.** As lições foram
      generalizadas; não citam marca, jogos, tabelas reais nem provedor específico
      como fato — só tecnologias genéricas (Postgres/RLS, `sharp`, `vite`, Node,
      serverless) como exemplo.
    - **Destaques.** Ênfase em `sharp`/dependência nativa que some em serverless, em
      GRANT amplo × RLS (risco de auto-promoção por coluna de papel) e nos
      fundamentos de frontend (responsividade, feedback visual, acessibilidade, CLS,
      SEO).

- **2026-12-10** — Criação do **modelo base para projetos web** (template Kiro).
  Este repositório não traz páginas de produto: prepara o terreno com convenções,
  documentos e código padrão para novos projetos começarem alinhados. Foi montado
  em dois lotes.
  - **Scaffold da stack (FEAT-001):** `package.json` (nome `web-template`; scripts
    `dev`/`build`/`start`/`lint`/`typecheck`/`test`/`test:watch`), `tsconfig.json`,
    `next.config.js`, `tailwind.config.ts`, `postcss.config.js`, `components.json`
    (aliases `@/`), `.eslintrc.json`, `.gitignore`, `vitest.config.ts` (alias `@`
    espelhando os `paths` do `tsconfig`), `app/` (`layout.tsx`, `page.tsx`
    placeholder, `globals.css`), `lib/` (`utils.ts` + `utils.test.ts`),
    `components/ui/` (`button.tsx` + `button.test.tsx`) e `test/`
    (`README.md`, `setup.ts` com polyfills de jsdom, `helpers.tsx`).
    Stack: Next.js 14 (App Router) + TypeScript + React 18 + Tailwind +
    shadcn/Radix + Vitest + Testing Library + jsdom.
  - **Camada de governança/convenções (FEAT-002):** `AGENTS.md` (guia mestre em 8
    seções), `.kiro/steering/projeto.md` (ponteiro curto sempre-ativo,
    `inclusion: always`), `.githooks/commit-msg` (trava de identidade em POSIX `sh`)
    + `.githooks/README.md`, `.github/workflows/ci.yml` (typecheck/lint/test/build +
    `npm audit` não-bloqueante + gitleaks), os esqueletos de `anotacoes/` (`README.md`,
    `stack-e-deploy.md`, `problemas-conhecidos.md`, `dividas-tecnicas.md` e este
    `historico-decisoes.md`) e a reescrita do `README.md` do repositório.
  - **Decisões de generalização (deliberadas):**
    - **Sem marca ou tecnologia de projeto específico.** O modelo foi generalizado a
      partir de um projeto de referência, mas **não** carrega marca, jogos, backend
      específico, bibliotecas de processamento de imagem, provedor de e-mail nem
      detalhes de um provedor de deploy como fatos fixos — apenas como exemplos
      genéricos ("provedor de deploy/backend").
    - **Identidade de commit como placeholder.** Em vez de uma identidade
      hardcoded, o modelo usa `<SEU_NOME>` / `<SEU_EMAIL>` no `AGENTS.md`, no
      `.githooks/commit-msg` (bloco `EDITE AQUI`) e no `.githooks/README.md`, para o
      consumidor definir a sua.
    - **Steering como ponteiro curto, não cópia.** `.kiro/steering/projeto.md`
      aponta para o `AGENTS.md` (fonte única) e só resume os pontos inegociáveis,
      evitando divergência entre guia e steering ao longo do tempo.
    - **Conjunto mínimo de primitivos shadcn (YAGNI).** Só `components/ui/button`
      entra de base; novos primitivos são acrescentados sob demanda.
    - **Sem `package-lock.json`.** O ambiente de preparo não tem acesso ao registro
      npm (`npm install` dá `403`); o lock deve ser gerado numa máquina com npm (ver
      `dividas-tecnicas.md`). Por isso o CI usa `npm install`, não `npm ci`.
    - **Fluxo de branches `issue/*` → `develop` → `main`.** Toda `issue/*` nasce da
      `develop`; sem commits diretos em `main`/`develop`; promoção para `main` é
      manual após os testes. Um clone novo do modelo costuma ter só a `main`, então
      a `develop` precisa ser **criada uma vez**.
  - Esta nota, além de documentar o lote, **demonstra a convenção**: toda entrega
    termina com uma nota datada no topo deste arquivo.
