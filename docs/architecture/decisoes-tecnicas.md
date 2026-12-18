# Decisões técnicas do Dev Bloquinho — o porquê de cada uma

> **O que é este documento:** um registro explicativo das decisões tomadas na construção do backend obrigatório, com contexto, problema, alternativas, escolha, justificativa, vantagens, desvantagens e consequências. Cada decisão aprovada por você corresponde a um ADR (ADR 0001 a 0005) e todas foram consolidadas aqui em um único arquivo de leitura. Decisões técnicas de implementação (tomadas por mim dentro do que foi aprovado) estão separadas e identificadas como tal.
>
> **Data:** 17 e 18 de dezembro de 2026.

**Legenda de origem da decisão**

- **Você aprovou** — passou pelo processo de alternativas + pergunta de motivação + sua confirmação.
- **Decisão técnica de implementação** — escolha minha para viabilizar o que foi aprovado; pode ser revista por você a qualquer momento.
- **Pendente** — ainda não decidido; não foi implementado.

## Resumo

| # | Tema | Escolha | Origem |
|---|---|---|---|
| D1 | Estratégia de testes | Apenas testes unitários do service com Jest, mockando o `Model` do Mongoose; sem e2e automatizado | Você aprovou |
| D2 | Validação e tratamento de erros | Validação estrita com `ValidationPipe` global e formato de erro padrão do Nest; 400/404 sem 500 por entrada do usuário | Você aprovou |
| D3 | Organização interna do módulo `ideias` | Controller fino → service injetando `Model<Ideia>` direto; schemas, DTOs e regras separados | Você aprovou |
| D4 | Monorepo e npm Workspaces | Monorepo com workspaces em `apps/*`, API em `apps/api`; sem `web`/`shared` por enquanto | Você aprovou |
| D5 | Docker Compose e ambiente | API em imagem de produção multi-stage + MongoDB sem autenticação, healthcheck e volume; `.env` + `.env.example` | Você aprovou |
| D6 | Versões da stack | NestJS 11 (CommonJS) e TypeScript 5.9, em vez de Nest 12 (ESM) e TypeScript 7 | Técnica |
| D7 | Modelagem do documento | Coleção única `ideias`, comentário como subdocumento com `_id`, timestamps em português, `versionKey: false`, índice multikey em `tags` | Técnica |
| D8 | Operações de escrita | `$inc` + `$set` para curtir; `$push` + `$set` para comentar; `findByIdAndDelete` para excluir; guarda de id → 404 | Técnica |
| D9 | Detalhes de validação | Mensagens em pt-BR, trim antes de validar, `@ValidateIf` para rejeitar `null`, tags normalizadas no service | Técnica |
| D10 | Documentação Swagger | `/docs` com DTOs de resposta próprios para documentar a saída, sem acoplar ao schema | Técnica |
| D11 | Configuração e bootstrap | `ConfigModule` global lendo `.env` da raiz; `MONGODB_URI` obrigatória no boot; `0.0.0.0` para Docker | Técnica |
| D12 | Dockerfile | Build em um estágio + `npm prune --omit=dev` e imagem final preservando o layout de `node_modules` do workspace | Técnica |
| D13 | Dependências | Só o necessário; sem `supertest`/`mongodb-memory-server`, sem Prisma, sem plugin do Swagger | Técnica |
| D14 | Testes unitários | 13 testes no service com `Test.createTestingModule` e `getModelToken`, cobrindo regras e formato das operações | Técnica |
| D15 | Git e entrega | Gitflow e commits pequenos planejados; estado atual do repositório e pendências | Processo |

---

# Parte 1 — Decisões aprovadas por você

## D1 — Estratégia de testes (ADR 0001)

**Contexto.** O PDF pede testes como diferencial ("testes unitários do service ou testes e2e dos endpoints com Jest") e avalia o funcionamento real dos endpoints: status, validação, 404, persistência e índice.

**Problema.** Precisávamos de uma rede de segurança para o contrato HTTP sem estourar o prazo, e de uma escolha sobre o que testar e contra o que testar.

**Alternativas.**

- **A — Só unitários do service** com o `Model` do Mongoose mockado.
- **B — Só e2e** com Supertest contra MongoDB real (Compose ou `mongodb-memory-server`).
- **C — Ambos:** e2e como espinha dorsal + unitários do service.

**Escolha.** **A.** Você respondeu que prefere aprofundar testes unitários com mocks porque já teve contato com testes unitários e com banco mockado em outra API, e depois confirmou "deixa só unitário" mesmo após eu apresentar o trade-off.

**Por que essa escolha foi registrada como sua, e não minha.** Minha recomendação era **C com prioridade em e2e**: os unitários com mock provam regras do service, mas não provam que `POST /ideias` devolve 201, que o `ValidationPipe` rejeita corpo inválido com 400, que `:id` inválido vira 404 (e não 500) nem que o índice é usado. Como você já tinha experiência com a técnica de mocks, o ganho de aprendizado de repeti-la era menor do que aprender e2e. Você optou conscientemente por A, o que é legítimo como escolha de aprendizado; o custo é a verificação manual do contrato HTTP.

**Vantagens.**

- Testes rápidos, rodam sem banco e sem Docker.
- Atendem ao diferencial 7 na forma "testes unitários do service".
- Aprofundam Jest + `@nestjs/testing` + injeção de dependência + mocks de query do Mongoose.

**Desvantagens.**

- Não detectam regressões de rota, status HTTP, `ValidationPipe`, serialização, persistência real, timestamps reais ou uso de índice.
- Mocks podem divergir do comportamento real do Mongoose (por exemplo, opções de update e validação de subdocumento).

**Consequências.**

- Não foram instalados `supertest`, `@types/supertest` nem `mongodb-memory-server`.
- A validação do contrato HTTP (Fase 5) será **manual**, via Swagger/curl, seguindo checklist: os 6 endpoints, 400, 404, ausência de 500, persistência, índice (`getIndexes()` e `explain()`) e `docker compose up --build` do zero.
- Se o prazo permitir e você quiser depois, adicionar e2e não exige mudar a arquitetura: basta subir o app Nest e apontar para um banco de teste.

## D2 — Validação e tratamento de erros (ADR 0002)

**Contexto.** O PDF é explícito: dados inválidos no corpo → 400 com a mensagem do que está errado; `:id` inexistente ou inválido → 404; nenhum endpoint pode devolver 500 por causa de entrada do usuário. Várias regras do PDF admitem mais de uma leitura (campos extras, `null`, tags vazias etc.).

**Problema.** Definir o que é aceito, o que é rejeitado, com qual status e em qual formato de erro — de forma única, documentada e testável.

**Alternativas.**

1. **Tolerante:** `whitelist: true` apenas remove campos desconhecidos em silêncio; `@IsOptional()` aceita `null`; regras mínimas.
2. **Estrita, com o formato de erro padrão do Nest (escolhida):** `whitelist: true` + `forbidNonWhitelisted: true` + `transform: true`; DTOs com mensagens claras; opcionais ausentes permitidos, `null` rejeitado; erros no formato padrão do Nest (`{ statusCode, message, error }`).
3. **Estrita com filtro de exceção customizado:** formato de erro próprio, ex.: `{ erros: [...] }`.

**Escolha.** **Alternativa 2**, com a tabela de comportamentos que você aprovou ao responder "2" sem ressalvas.

**Por que.**

- A leitura "tolerante" descartaria `curtidas` enviado na criação em silêncio, contrariando "não pode ser enviado". Com `forbidNonWhitelisted`, qualquer campo fora do DTO (incluindo `curtidas`, `comentarios`, `criadoEm`, `atualizadoEm`, `_id`) gera 400 — o cliente descobre o erro.
- O formato padrão do Nest já entrega "a mensagem do que está errado" num array de mensagens; um filtro customizado seria abstração sem necessidade para o escopo, além de afastar o formato do que um avaliador de Nest espera.
- Rejeitar `null` em campos opcionais evita que o valor chegue ao Mongoose como `null` e gere comportamento confuso ou erro não tratado.

**Regras resultantes (todas aprovadas).**

| Entrada | Comportamento |
|---|---|
| `curtidas`, `comentarios`, `criadoEm`, `atualizadoEm`, `_id` ou campo desconhecido no corpo | 400 |
| `titulo` ausente, vazio/só espaços, não string ou com mais de 80 caracteres | 400 (trim antes de validar) |
| `descricao` ausente | campo omitido na resposta; `null`, não string ou com mais de 500 caracteres → 400 |
| `autor` ausente, vazio/só espaços ou não string | 400 (sem limite máximo inventado) |
| `tags` não array, item não string, item vazio/só espaços | 400; válidas: trim, minúsculas, sem repetição, preservando a ordem |
| Comentário: `autor` ou `texto` ausente/vazio/só espaços; `criadoEm` ou outro campo extra no corpo | 400; `criadoEm` gerado pela API |
| `:id` fora do formato de 24 hexadecimais ou inexistente | 404 nas três rotas com `:id` |
| `?tag=` vazio, `?tag` repetida (`?tag=a&tag=b`) | 400; `?tag=FRONT` filtra por `front` |
| `?tag` ausente | lista todas as ideias |
| JSON malformado / corpo não-objeto | 400 (confirmado na verificação manual: `Unexpected end of JSON input`) |

**Vantagens.** Contrato explícito; erros claros e previsíveis; menos código do que um filtro próprio; fácil de documentar no Swagger e de explicar no README.

**Desvantagens.** Clientes precisam enviar exatamente os campos do contrato (campos extras são rejeitados); mensagens nos DTOs exigem manutenção; cada regra precisa ser validada manualmente (por causa da D1).

**Consequências.** `ValidationPipe` global em `main.ts`; DTOs detalhados em `apps/api/src/ideias/dto/`; guarda de ObjectId no service; nenhum tratamento especial de `CastError` foi necessário porque o id é validado antes de chegar ao Mongoose.

## D3 — Organização interna do módulo `ideias` (ADR 0003)

**Contexto.** O PDF avalia "módulo, controller, service, schema e DTOs separados, com nomes claros". Havia margem para escolher o grau de separação em camadas.

**Problema.** Onde colocar cada responsabilidade e quanto de abstração usar sem cair em complexidade desnecessária.

**Alternativas.**

1. **Service idiomático com `Model<Ideia>` direto (escolhida):** `@InjectModel(Ideia.name) private ideiaModel: Model<Ideia>`; controller fino; service com regras e exceções HTTP do Nest.
2. **Camada de repositório própria** (`IdeiasRepository`): interface + implementação Mongoose, service independente do banco.
3. **Casos de uso separados** (`CriarIdeiaUseCase`, `CurtirIdeiaUseCase`...): um arquivo por operação.

**Escolha.** **Alternativa 1** (você respondeu "1" e confirmou "A" na Pergunta 4).

**Por que.**

- É o padrão que o ecossistema Nest + Mongoose espera e o que o avaliador reconhece; o PDF quer ver modelagem e operadores do MongoDB, e isso fica visível no service.
- A alternativa 2 acrescentaria uma camada que basicamente reexporta métodos do `Model`, escondendo o Mongoose sem ganho real para um único modelo; a alternativa 3 multiplicaria classes (6 operações) com risco de não terminar no prazo.
- O `Model` já é a abstração que a injeção de dependência do Nest oferece; nos testes unitários ele é substituído por um mock via `getModelToken`.

**Como as responsabilidades ficaram divididas.**

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| Módulo | `ideias.module.ts` | Registra o schema (`MongooseModule.forFeature`) e liga controller + service |
| Controller | `ideias.controller.ts` | Rotas, status HTTP (201 padrão, 204 no DELETE), parâmetros/body/query, decorators do Swagger; nenhuma regra de negócio e nenhum `try/catch` |
| Service | `ideias.service.ts` | Regras: normalizar tags, forçar `curtidas: 0` e `comentarios: []`, montar operadores atômicos, gerar datas, validar formato do id → `NotFoundException` |
| Schemas | `schemas/ideia.schema.ts`, `schemas/comentario.schema.ts` | Forma do documento, tipos, defaults, timestamps, índice; `Comentario` em arquivo próprio por ser um subdocumento com regras próprias |
| DTOs de entrada | `dto/criar-ideia.dto.ts`, `dto/criar-comentario.dto.ts`, `dto/listar-ideias.dto.ts` | Contrato de entrada, validação com `class-validator`, metadados de entrada do Swagger |
| DTOs de resposta | `dto/ideia-resposta.dto.ts`, `dto/comentario-resposta.dto.ts` | Apenas documentar a saída no Swagger |
| Utilidade de DTO | `dto/transformacoes.ts` | `apararTexto` e `apararTags` reutilizados pelos DTOs |

**Por que o service lança exceções HTTP do Nest.** `NotFoundException` é capturada pelo filtro de exceções padrão e vira 404 automaticamente. A alternativa (erros de domínio + filtro customizado) seria mais pura, porém é a mesma complexidade que rejeitamos na D2.

**Vantagens.** Menos arquivos, leitura direta do fluxo, alinhado ao PDF e rápido de entregar; regras de negócio isoladas no service e testáveis.

**Desvantagens.** O service conhece o Mongoose (trocar de banco exigiria mudá-lo); testes unitários precisam mockar cadeias de query; `NotFoundException` acopla o service ao HTTP.

**Consequências.** Estrutura de pastas `apps/api/src/ideias/` com `dto/`, `schemas/`, controller, service, module e spec; `Comentario` fora do schema da ideia.

## D4 — Monorepo e npm Workspaces (ADR 0004)

**Contexto.** O seu plano define um monorepo com `apps/api`, futuro `apps/web`, `packages/shared` só se necessário, `infra/docker` e `docs/architecture/decisions`. O backend é o primeiro entregável; o frontend é diferencial.

**Problema.** Como organizar o repositório e se os npm Workspaces compensam para este escopo.

**Alternativas.**

- **A — Monorepo com npm Workspaces (escolhida):** raiz com `private: true` e `"workspaces": ["apps/*"]`; API em `apps/api`; sem `apps/web` nem `packages/shared` até existir necessidade real.
- **B — Um projeto Nest único na raiz:** mais simples, porém foge da estrutura que você pediu e exigiria migração depois.
- **C — Ferramentas de monorepo (Nx, Turborepo) ou pnpm/yarn workspaces:** recursos extras sem retorno para um app só.

**Escolha.** **A** (Pergunta 5: "A").

**Por que.**

- É a estrutura que você quer aprender e já documentou; o custo de montar workspaces é baixo e evita migração futura quando o frontend existir.
- Um único `package-lock.json`, um `node_modules` raiz e scripts na raiz (`npm run start:dev` delega com `-w apps/api`) simplificam o uso.
- `packages/shared` e `apps/web` não são criados antes de precisarem: evita pastas vazias e abstração antecipada.

**Vantagens.** Um repositório e um lockfile; scripts centralizados; prepara o frontend e tipos compartilhados; o isolamento do app fica claro em `apps/api`.

**Desvantagens.** Com um app só, não há ganho técnico imediato; o Nest CLI precisa rodar dentro de `apps/api`; o Docker precisa de contexto na raiz; o npm pode aninhar dependências em `apps/api/node_modules` (foi o que causou o problema corrigido na D12); `ConfigModule` precisa procurar o `.env` dois níveis acima.

**Consequências.**

- Raiz em `C:\Users\Notebook\Documents\Dev Bloquinho\dev-bloquinho` (as pastas vazias `bloco-api` e `bloco-web` não foram usadas).
- Scripts na raiz: `build`, `start`, `start:dev`, `start:prod`, `test`, `test:watch`, `test:cov` — todos com `npm run ... -w apps/api`.
- Docker build com contexto `.` e `dockerfile: infra/docker/api.Dockerfile`.

## D5 — Docker Compose e ambiente (ADR 0005)

**Contexto.** O PDF exige MongoDB rodando via Docker Compose, com `docker compose up` subindo banco e API, e nenhuma credencial ou URL de banco no repositório (usar `.env` e entregar `.env.example`).

**Problema.** Como garantir que `docker compose up` funcione do zero, de forma reproduzível, sem credenciais e com a API esperando o banco ficar pronto — e qual a estratégia de execução (produção vs desenvolvimento) e de autenticação do Mongo.

**Alternativas.**

1. **A — API em imagem de produção multi-stage + Mongo sem autenticação, healthcheck e volume (escolhida):**
   - `mongo:8` com healthcheck (`mongosh --eval "db.adminCommand('ping').ok"`), volume nomeado `mongo_data` e porta publicada apenas em `127.0.0.1:27017`.
   - `api` construída de `infra/docker/api.Dockerfile`, com `depends_on: mongo: condition: service_healthy`.
   - No Compose, o serviço `api` recebe `PORT: 3000` e `MONGODB_URI: mongodb://mongo:27017/dev_bloquinho` por `environment` (endereço interno da rede, sem credenciais); a porta do host é `${PORT:-3000}:3000`.
   - `.env` é gitignored e copiado de `.env.example` (`PORT=3000`, `MONGODB_URI=mongodb://localhost:27017/dev_bloquinho`).
2. **B — API em modo dev no Compose** (bind mount + watch dentro do contêiner).
3. **C — Autenticação no Mongo** com usuário/senha em `.env` e URI com credenciais.

**Escolha.** **A** (Pergunta 6: "A").

**Por que.**

- A imagem de produção funciona igual em qualquer máquina e não depende de hot reload; `docker compose up --build` é o comando único que o avaliador vai rodar.
- O healthcheck + `condition: service_healthy` evitam o ciclo em que a API inicia antes de o Mongo aceitar conexões e entra em restart (o `MongooseModule` tenta conectar no boot).
- O volume garante que os dados sobrevivem a `docker compose down` / `up`.
- Sem autenticação no Mongo não há credenciais para gerenciar, o que atende à regra de "nenhuma credencial no repositório" da forma mais simples; a porta em loopback reduz a exposição. A alternativa C adicionaria usuário inicial, URI com senha e mais pontos de falha sem ganho para o escopo local.
- O mesmo `.env` serve para rodar a API localmente (`npm run start:dev`, que lê `mongodb://localhost:27017/dev_bloquinho`) e para o Compose, que sobrescreve a URI dentro do contêiner para `mongodb://mongo:27017/dev_bloquinho`. O `.env.example` contém apenas exemplo local sem credenciais; o `.env` real não é versionado.

**Vantagens.** Ambiente reproduzível; um comando sobe tudo; dados persistentes; API magra (sem devDependencies); nenhuma credencial no repositório; ordem de inicialização garantida.

**Desvantagens.** Qualquer mudança no código exige `docker compose up --build`; para desenvolver com hot reload é preciso rodar a API fora do Docker (com o Mongo do Compose no ar) — documentar no README; a primeira subida baixa a imagem do Mongo e instala dependências (mais lenta).

**Consequências.** `docker-compose.yml` na raiz com os serviços `mongo` e `api`; `infra/docker/api.Dockerfile`; `.env.example` versionado e `.env` ignorado; `.dockerignore` exclui `node_modules`, `dist`, `.env` e `.git` do contexto de build.

---

# Parte 2 — Decisões técnicas de implementação

Estas decisões não passaram por pergunta de motivação; foram tomadas por mim para viabilizar as decisões aprovadas. Estão aqui para você entender, questionar e, se quiser, mudar.

## D6 — NestJS 11 e TypeScript 5.9 em vez das versões mais recentes

**Contexto e problema.** Ao consultar o registro npm, as versões mais recentes eram NestJS 12.7.2, TypeScript 7.0.2, Mongoose 9.13.6, Jest 30.5.2. Com Nest 12 instalado, `npm test` falhou ao carregar `@nestjs/common`:

```text
Must use import to load ES Module: .../@nestjs/common/index.js
The file contains ESM syntax (import/export) that could not be executed as CommonJS.
```

**Causa.** O NestJS 12 passou a ser **somente ESM** (`"type": "module"` no `package.json`). O ts-jest transpila os testes para CommonJS e o Jest 30 não conseguiu carregar as dependências ESM do Nest. Além disso, o ts-jest declara suporte a TypeScript `<7`, então TypeScript 7 também não era compatível.

**Alternativas.**

- Migrar o projeto para ESM (`module: NodeNext`, imports relativos com extensão `.js`, configuração ESM do Jest). Mais moderno, porém mais configuração e risco perto do prazo.
- Fixar **NestJS 11** (CommonJS) com TypeScript 5.9, mantendo Jest + ts-jest em CommonJS.

**Escolha e por quê.** NestJS `^11.2.14`, `@nestjs/config` `^4.0.4`, `@nestjs/mongoose` `^11.0.4`, `@nestjs/swagger` `^11.4.8`, `@nestjs/cli` `^11.0.24`, `@nestjs/testing` `^11.2.14`, Mongoose `^8.24.15`, TypeScript `~5.9.3`. Priorizei a stack que builda e testa com a configuração padrão do Nest, sem gastar o prazo em migração ESM.

**Vantagens.** Build (`nest build`) e testes funcionam sem configuração exótica; TypeScript 5.9 é estável; todos os requisitos do PDF são atendidos.

**Desvantagens.** Não está na versão major mais recente do Nest; uma futura atualização para o Nest 12 exigirá migrar o projeto para ESM (mudar `tsconfig`, imports relativos e a configuração do Jest).

**Consequências.** Versões fixadas em `apps/api/package.json`; `package-lock.json` gerado com elas. Quando fizer sentido, a migração para ESM pode ser um estudo separado.

## D7 — Modelagem do documento no MongoDB

**Contexto.** O PDF exige coleção única `ideias`, tags e comentários dentro do documento, e um índice para o filtro por tag.

**Escolhas e por quê.**

- **Uma coleção (`ideias`) e comentários como subdocumento.** `Comentario` fica em `schemas/comentario.schema.ts` e é embutido em `Ideia` com `@Prop({ type: [ComentarioSchema], default: [] })`. Assim, ler uma ideia já traz seus comentários e excluir a ideia exclui os comentários juntos, sem `join` nem exclusão em cascata manual. O `Comentario` tem arquivo próprio porque tem regras próprias (`autor`, `texto`, `criadoEm` obrigatórios) e fica mais legível.
- **`_id` mantido nos comentários.** O exemplo do PDF não mostra `_id` em comentário, mas o diferencial "Remover comentário" precisa de `:comentarioId`. O Mongoose gera `_id` automaticamente em subdocumentos; mantive e explicitei um `new Types.ObjectId()` no `$push`. Efeito colateral: cada comentário na resposta tem um campo `_id` além de `autor`, `texto` e `criadoEm`. Se o avaliador for estrito quanto ao formato do exemplo, isso pode chamar atenção; a justificativa é o identificador estável do comentário.
- **`versionKey: false`.** Desliga o campo `__v` que o Mongoose adicionaria; a resposta fica com os campos do contrato.
- **Timestamps com nomes em português.** `timestamps: { createdAt: 'criadoEm', updatedAt: 'atualizadoEm' }` faz o Mongoose criar as duas datas na criação, no formato do PDF. Datas em JSON saem como texto ISO 8601.
- **Defaults.** `tags: []` e `comentarios: []`; `curtidas` tem `default: 0` e `min: 0`, mas na criação o service passa `curtidas: 0` explicitamente — o schema é a segunda camada de proteção, não a única.
- **`descricao` opcional.** Sem default: quando não enviada, o campo não existe no documento e não aparece na resposta; enviada, é armazenada com trim.
- **Índice `IdeiaSchema.index({ tags: 1 })`.** É um índice **multikey**: o MongoDB indexa cada elemento do array `tags`. O filtro `{ tags: tag }` usa esse índice. Alternativa considerada: índice composto `{ tags: 1, criadoEm: -1 }`, que também cobriria a ordenação por data; ele pode ser avaliado depois com `explain()`, mas o índice simples é o mínimo que o PDF pede e evita otimização prematura.

**Consequências.** Documento final tem `_id`, `titulo`, `descricao` (quando enviada), `autor`, `tags`, `curtidas`, `comentarios`, `criadoEm` e `atualizadoEm`; o índice aparece em `db.ideias.getIndexes()` como `tags_1` (ou nome equivalente).

## D8 — Por que e como as escritas são atômicas

**Problema.** Se curtir ou comentar fizer `ler documento → alterar em JS → save()`, duas requisições simultâneas podem sobrescrever uma à outra (lost update) e o documento inteiro é regravado. O PDF avalia explicitamente que curtir e comentar alterem o documento existente, não o regravem inteiro.

**Escolhas e por quê.**

- **Criar (`POST /ideias`)** — `this.ideiaModel.create({...})` com `curtidas: 0` e `comentarios: []` definidos no service. O DTO não tem esses campos e o `forbidNonWhitelisted` rejeita quem tentar enviá-los, então o cliente nunca influencia o contador inicial.
- **Curtir (`PATCH /ideias/:id/curtir`)** — `findByIdAndUpdate(id, { $inc: { curtidas: 1 }, $set: { atualizadoEm: agora } }, { new: true, timestamps: false })`.
  - `$inc` soma 1 no próprio banco, sem ler-trazer-reescrever; curtidas simultâneas não se perdem.
  - `$set` atualiza `atualizadoEm` no mesmo update (atômico).
  - `new: true` devolve o documento já atualizado (sem isso o Mongoose devolve o estado anterior).
  - `timestamps: false` desliga a atualização automática do `atualizadoEm` pelo Mongoose para que o valor gravado seja exatamente o mesmo `agora` do `$set` (comportamento previsível).
- **Comentar (`POST /ideias/:id/comentarios`)** — `findByIdAndUpdate(id, { $push: { comentarios: { _id: new Types.ObjectId(), autor, texto, criadoEm: agora } }, $set: { atualizadoEm: agora } }, { new: true, timestamps: false, runValidators: true })`.
  - `$push` acrescenta um item ao array sem regravar o documento inteiro.
  - `_id`, `criadoEm` são gerados pela API; o DTO só tem `autor` e `texto`.
  - `runValidators: true` valida o subdocumento contra o `ComentarioSchema`.
- **Listar (`GET /ideias` e `?tag=`)** — `find(filtro).sort({ criadoEm: -1, _id: -1 })`. O desempate por `_id` mantém a ordem estável quando duas ideias são criadas no mesmo milissegundo. Com tag, o filtro é `{ tags: tagNormalizada }`; sem tag, `{}`.
- **Excluir (`DELETE /ideias/:id`)** — `findByIdAndDelete(id)`; os comentários embutidos vão junto. O controller usa `@HttpCode(204)`, garantindo 204 sem corpo.
- **Id inválido → 404, não 500.** Se um id fora do formato ObjectId chegasse ao Mongoose, ele lançaria `CastError` e o Nest devolveria 500. O service valida antes com `/^[a-f\d]{24}$/i` e lança `NotFoundException`. Depois, para cada operação, se a consulta retornar `null`, também lança `NotFoundException`. Assim, id inválido e id inexistente têm o mesmo 404, como o PDF pede.

**Consequências.** Toda alteração usa operador do MongoDB; os testes unitários verificam o formato exato do update e das opções enviadas ao `Model` mockado; a verificação manual deve confirmar que só `curtidas`/`comentarios` e `atualizadoEm` mudam.

## D9 — Validação: detalhes de implementação da D2

- **Helpers de transformação.** `apararTexto` (trim em strings) e `apararTags` (trim em cada string do array) em `dto/transformacoes.ts`. Em valores de tipo errado eles não fazem nada, para que o `class-validator` rejeite com mensagem adequada em vez de mascarar o erro.
- **`@ValidateIf((_, valor) => valor !== undefined)` nos opcionais.** Escolhido em vez de `@IsOptional()` porque `@IsOptional()` pula a validação quando o valor é `null` — e nós decidimos que `null` é 400. Com `ValidateIf`, ausente é aceito e `null` falha nos validadores do campo.
- **Mensagens em português nos DTOs** (`titulo é obrigatório`, `titulo deve ter no máximo 80 caracteres`, `cada tag deve ser uma string`...). O `forbidNonWhitelisted` usa a mensagem padrão em inglês do Nest ("property X should not exist") para campos extras.
- **Limites.** Só os do PDF: `titulo` até 80, `descricao` até 500. Não inventei limites máximos para `autor`, `texto` de comentário nem para quantidade de tags, para não rejeitar entradas que o PDF considera válidas.
- **Normalização de tags no service.** `trim` + minúsculas + descarte de vazias + `Set` (preservando a primeira ocorrência e a ordem). Fica no service, não no DTO, porque é regra de negócio e precisa aparecer nos testes unitários do service. O DTO apara espaços apenas para que `"  "` seja detectado como tag vazia e vire 400.
- **Normalização da query `tag`.** O DTO apara e rejeita vazia; o service aplica `trim().toLowerCase()` antes do filtro. `?tag=a&tag=b` chega como array, não passa em `@IsString` e vira 400.
- **Controller sem lógica.** Só recebe dados já validados e chama o service; `DELETE` converte o retorno em 204 sem corpo.

## D10 — Documentação Swagger

- **`/docs` montado em `main.ts`** com `DocumentBuilder` (título "Dev Bloquinho API", descrição, versão 1.0, tag `ideias`). O JSON gerado descreve as rotas, parâmetros e corpos.
- **DTOs de resposta separados.** `IdeiaRespostaDto` e `ComentarioRespostaDto` existem só para o Swagger (`@ApiProperty` com exemplos, datas ISO, `_id`). Alternativa seria decorar o schema do Mongoose com anotações do Swagger; isso misturaria documentação de API com persistência. O plugin CLI do Swagger economizaria anotações, mas adicionaria configuração para pouco ganho aqui.
- **Controller anotado por rota** com `@ApiOperation`, `@ApiParam` (exemplo de id), `@ApiQuery` (`tag` opcional), `@ApiCreatedResponse`, `@ApiOkResponse`, `@ApiNoContentResponse`, `@ApiBadRequestResponse`, `@ApiNotFoundResponse`. As descrições explicam que campos protegidos geram 400 e que id inválido gera 404.

## D11 — Configuração, `.env` e bootstrap

- **`ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] })`.** Ponto importante de monorepo: os scripts do workspace rodam com `cwd` em `apps/api`, então `.env` (raiz) fica em `../../.env`. A lista tenta primeiro `.env` no diretório atual (útil se a API for executada da raiz) e depois `../../.env`. No Docker, o arquivo não existe no contêiner, mas as variáveis vêm do `environment` do Compose e o `ConfigModule` não falha por arquivo ausente.
- **`MongooseModule.forRootAsync` com `ConfigService.getOrThrow('MONGODB_URI')`.** Se a variável não existir, o boot falha com erro claro em vez de tentar conectar a uma URI implícita.
- **`PORT` com fallback 3000 e `app.listen(port, '0.0.0.0')`.** Escutar em `0.0.0.0` permite que a porta publicada do Docker alcance o processo dentro do contêiner.
- **`@nestjs/config` na versão 4**, compatível com Nest 11.

## D12 — Dockerfile: por que mudei o desenho no meio do caminho

**Primeira tentativa.** Dois estágios de dependência: `prod-deps` rodava `npm ci --omit=dev` copiando apenas os `package.json`; `build` rodava `npm ci` + build; `runtime` copiava `node_modules` da raiz e o `dist`, com `CMD ["node", "dist/main.js"]`.

**O que deu errado.** O contêiner da API entrou em loop de reinício com `Error: Cannot find module '@nestjs/common'`. Investigando a imagem, a raiz `/app/node_modules` tinha dependências, mas não os pacotes `@nestjs/*` — eles estavam em `/app/apps/api/node_modules`. Com npm Workspaces, nem tudo é elevado (hoisted) para a raiz: parte das dependências fica aninhada no workspace. O estágio que só copiava o `node_modules` da raiz perdia essas dependências.

**Correção.**

- Um único estágio `build`: `npm ci` (com manifests da raiz e do workspace) → copia `apps/api` → `npm run build -w apps/api` → `npm prune --omit=dev` (remove devDependencies do layout já montado, preservando onde cada dependência está).
- Estágio `runtime`: copia `/app/node_modules`, `/app/apps/api/node_modules`, `/app/apps/api/package.json` e `/app/apps/api/dist`; roda `node apps/api/dist/main.js` a partir de `/app`. Assim o Node encontra as dependências nos dois níveis, como no build.
- Alternativa considerada e rejeitada: copiar o `/app` inteiro (mais simples, porém levaria código-fonte, configs e arquivos desnecessários para a imagem).

**Segunda correção — build incremental levando `dist` vazio para a imagem.** Depois da correção acima, a imagem final foi gerada sem nenhum `.js`: `node apps/api/dist/main.js` falhava com `Cannot find module` e o contêiner entrava em loop de reinício. A causa era o arquivo `apps/api/tsconfig.build.tsbuildinfo` gerado pelo build incremental (`"incremental": true` no `tsconfig.json`): ele entrava no contexto do Docker e fazia o `tsc` acreditar que os `.js` já tinham sido emitidos, então o build só produzia os `.d.ts`. Correção: `**/*.tsbuildinfo` no `.dockerignore` (e no `.gitignore`), `"incremental": false` em `apps/api/tsconfig.build.json` e `"rootDir": "./src"` no `tsconfig.json` (garante `dist/main.js` na raiz do app, que é o caminho usado no `CMD`).

**Consequências.** A imagem final não tem Nest CLI, Jest, TypeScript nem o código-fonte; mantém o layout de resolução do workspace. Ela precisa ser reconstruída (`docker compose up --build`) quando o código muda. O `start:prod` local (`node dist/main.js`) também foi testado.

## D13 — Dependências: o que entrou e o que ficou de fora

**Produção (`dependencies`):** `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` (HTTP sobre Express), `@nestjs/config` (variáveis de ambiente), `@nestjs/mongoose` + `mongoose` (banco), `@nestjs/swagger` (documentação em `/docs`), `class-validator` + `class-transformer` (DTOs e transformações), `reflect-metadata` (decorators), `rxjs` (peer do Nest).

**Desenvolvimento (`devDependencies`):** `@nestjs/cli` (build/start/watch), `@nestjs/testing` (testes unitários com `TestingModule`), `jest`, `ts-jest`, `@types/jest`, `@types/node`, `@types/express`, `typescript ~5.9.3`.

**Fora, e por quê.**

- `supertest`/`@types/supertest` e `mongodb-memory-server`: só fariam sentido com e2e; descartados pela D1.
- `prisma`/`@prisma/client`: proibidos pelo PDF.
- `@nestjs/mapped-types` (`PartialType` etc.): não há DTO de update; as entradas são criação e listagem.
- Plugin CLI do Swagger: os decorators explícitos já documentam tudo.
- ESLint/Prettier: não são exigidos pelo PDF; não foram configurados para não gastar tempo. Se quiser, podem ser adicionados depois como melhoria.

**Justificativa do Jest.** O Jest vem com o ecossistema Nest e foi configurado diretamente em `apps/api/package.json` (`rootDir: src`, `testRegex: .*\.spec\.ts$`, `transform` via `ts-jest` usando o `tsconfig` do app, ambiente `node`, cobertura excluindo módulo e `main`). Scripts: `npm test`, `npm run test:watch`, `npm run test:cov` na raiz (delegam ao workspace).

## D14 — O que os 13 testes unitários cobrem (e o que não cobrem)

**Arquivo:** `apps/api/src/ideias/ideias.service.spec.ts`. **Técnica:** `Test.createTestingModule({ providers: [IdeiasService, { provide: getModelToken(Ideia.name), useValue: ideiaModelMock }] })`; o mock reproduz o encadeamento `find().sort().exec()`, `findByIdAndUpdate().exec()` e `findByIdAndDelete().exec()` com `jest.fn()`.

| Grupo | Cenários | O que verificam |
|---|---|---|
| `criar` (2) | normalização de tags + campos forçados; ausência de `descricao` e padrão de tags | tags com trim/minúsculas/sem repetição/vazias descartadas; `curtidas: 0`; `comentarios: []`; `descricao` não enviada quando ausente |
| `listar` (2) | sem filtro; com tag `'  FRONT  '` | filtro `{}` ou `{ tags: 'front' }`; ordenação `{ criadoEm: -1, _id: -1 }`; `.exec()` chamado |
| `curtir` (3) | atualização com `$inc`/`$set`; id inválido; id válido inexistente | operadores, `atualizadoEm` como `Date`, opções `{ new: true, timestamps: false }`, `NotFoundException` sem consultar o banco quando o id é inválido, `NotFoundException` quando retorna `null` |
| `comentar` (3) | `$push` com comentário gerado; id inválido; ideia inexistente | comentário com `_id`, `autor`, `texto`, `criadoEm` igual ao `atualizadoEm`; opções `{ new: true, timestamps: false, runValidators: true }`; `NotFoundException` nos dois casos |
| `remover` (3) | exclusão; id inválido; ideia inexistente | `findByIdAndDelete(id)` chamado, retorno `undefined`; 404 sem consultar o banco para id inválido; 404 para inexistente |

**O que os testes não cobrem** (consequência da D1): status HTTP reais, `ValidationPipe`, formato das respostas, persistência, comportamento real de `timestamps: false`, `runValidators`, índice e JSON malformado. Isso foi verificado manualmente na Fase 5, com o resultado registrado na D15.

## D15 — Git, Fluxo e estado atual

**Estratégia planejada (do seu briefing).** Gitflow: `main` estável e `develop` de integração; branches curtas por entrega (`chore/...`, `feat/...`, `test/...`, `docs/...`), mescladas em `develop` com `--no-ff`; commits pequenos com mensagens no estilo Conventional Commits em português (ex.: `feat(ideias): cria endpoint POST /ideias`), cada um dizendo o que mudou.

**Estado observado no momento em que este documento foi escrito.** O repositório está na branch `main`, com remoto `origin` apontando para `https://github.com/Gabriel-Lima-art/Dev-Bloquinho.git` e árvore limpa. O histórico contém commits que não foram criados nesta sessão (`first commit`, `chore: initialize monorepo configuration`, `teste` e um merge de `main`). A branch `develop` ainda não existe e o Gitflow descrito acima ainda não foi aplicado ao histórico. Não reescrevi histórico, não criei branch e não fiz push.

**Fechamento (18/12/2026).**

- **Verificação manual do contrato HTTP:** 50 verificações em 37 requisições contra o contêiner `dev-bloquinho-api-1`, zero falhas e zero respostas 500. Cobriu os 6 endpoints e status (201, 200, 200 com `?tag=`, 200 no curtir, 201 no comentário, 204 sem corpo no delete), normalização de tags, ordem da listagem, filtro case-insensitive, 400 para 14 tipos de corpo inválido (incluindo `curtidas`, `comentarios`, `_id`, `criadoEm`, `null`, tipos errados, limites), `?tag` vazia/repetida, JSON malformado, 404 para id malformado e inexistente nas três rotas com `:id`, persistência de curtir/comentar e atualização de `atualizadoEm`. Uma primeira rodada parecia bem-sucedida, mas batia no `start:dev` local que ocupava a porta 3000; após pará-lo, a rodada válida foi feita contra o contêiner.
- **Índice:** `db.ideias.getIndexes()` mostra `tags_1`; `explain('queryPlanner')` de `{ tags: 'front' }` usa `IXSCAN` no índice `tags_1`.
- **Subida do zero:** `docker compose down -v` seguido de `docker compose up --build -d` deixou `mongo` healthy e `api` Up; o README foi seguido à risca (inclusive a cópia do `.env.example`).
- **Qualidade:** `npm run build` e `npm test` (13/13) passam; `start:prod` local responde 200 em `/docs` e `/ideias`.
- **README:** escrito com execução do zero, execução local, variáveis, endpoints com exemplos reais, erros, testes, modelo e estrutura. A seção "Perguntas" está com as 5 perguntas do PDF e as respostas em branco, para serem escritas pelo autor.
- **Commits:** feitos commits pequenos e locais (build/Docker, docs, README). **Nenhum push foi feito**; o envio ao GitHub depende de confirmação. O e-mail do Git foi mantido como estava (`gabriellimamonteiro18@gmail`, sem `.com`) por decisão do autor, ciente de que o GitHub não vincula esses commits à conta.

**Pendências de Git/entrega.** Decidir sobre o e-mail do Git (hoje `gabriellimamonteiro18@gmail`, sem `.com`; os 4 commits antigos já estão no remoto com esse e-mail), fazer o push quando confirmado e, se quiser, aplicar o Gitflow em branches futuras.

---

# Parte 3 — O que NÃO foi decidido (pendente)

- **Frontend:** tecnologia (React com Vite ou Next, por exemplo), estado, requisições — só depois do backend validado. Nada de `apps/web` foi criado.
- **Identidade visual:** slogan, tipografia, logotipo, cores das notas dos cards, modo claro/escuro e confirmação do âmbar `#FFB703` — não inventados.
- **Diferenciais opcionais:** `GET /ideias/tags` (ranking via aggregation), busca por texto, paginação com total, ordenação por curtidas, `DELETE /ideias/:id/comentarios/:comentarioId`, testes e2e. Nenhum implementado ainda; os de baixo custo (ex.: ordenação e busca) dependem da sua escolha.
- **Respostas da seção "Perguntas" do README:** são suas, com suas palavras. Posso explicar os conceitos e revisar seu raciocínio, mas não escrevê-las. O README já está pronto para recebê-las.

---

# Parte 4 — Como as decisões atendem aos critérios do PDF

| Critério do PDF | Decisões que atendem | Status |
|---|---|---|
| Funcionamento (sobe pelo README e endpoints respondem) | D4, D5, D11, D12, D15 | Validado em 18/12/2026: subida do zero e 50 verificações manuais contra o contêiner |
| Modelagem (documento único, embutidos, alteração sem regravar tudo) | D7, D8 | Implementado e verificado (persistência de curtir/comentar) |
| Tratamento de erros (400, 404, sem 500 por entrada) | D2, D9, D15 | Implementado e verificado manualmente |
| Organização (módulo, controller, service, schema, DTOs) | D3, D10 | Implementado |
| Git (commits pequenos e mensagens claras) | D15 | Commits desta entrega feitos localmente; push aguardando confirmação |
| README e perguntas | D15 e pendências | README escrito; respostas das Perguntas aguardando o autor |
| Diferenciais | — | Nenhum implementado; opcionais, após os obrigatórios |

# Mapa rápido de arquivos

```text
package.json / package-lock.json        scripts da raiz e lockfile único (D4)
docker-compose.yml                      mongo + api (D5)
.env.example                            variáveis de exemplo, sem credenciais (D5, D11)
infra/docker/api.Dockerfile             build multi-stage e imagem final (D5, D12)
apps/api/package.json                   deps, scripts e configuração do Jest (D6, D13, D14)
apps/api/src/main.ts                    ValidationPipe global e Swagger em /docs (D2, D10, D11)
apps/api/src/app.module.ts              ConfigModule + conexão Mongoose (D11)
apps/api/src/ideias/ideias.module.ts    registro do schema e do controller/service (D3)
apps/api/src/ideias/schemas/*.ts        Ideia e Comentario, timestamps, índice (D7)
apps/api/src/ideias/dto/*.ts            entradas validadas e respostas para o Swagger (D2, D9, D10)
apps/api/src/ideias/ideias.service.ts   regras, normalização e operadores atômicos (D3, D8)
apps/api/src/ideias/ideias.controller.ts rotas, status e documentação (D3, D10)
apps/api/src/ideias/ideias.service.spec.ts  13 testes unitários (D1, D14)
apps/api/tsconfig.build.json             build sem incremental (D12)
docs/architecture/decisoes-tecnicas.md  este documento
README.md                               execução do zero, endpoints, erros, testes e Perguntas
```
